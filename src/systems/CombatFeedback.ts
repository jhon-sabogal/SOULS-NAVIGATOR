import { Vector3 } from "@babylonjs/core";
import type { AudioManager } from "@/audio/AudioManager";
import type { SoundName } from "@/audio/sounds";
import type { CameraController } from "@/camera/CameraController";
import { PARRYABLE } from "@/characters/CombatLight";
import type { CombatEvent } from "@/combat/CombatEvents";
import type { Substance } from "@/combat/Opponent";
import { GameConfig } from "@/core/GameConfig";
import type { TimeController, TimeEffect } from "@/core/TimeController";
import { SPELLS } from "@/magic/Spells";
import type { ActionRefusal } from "@/player/PlayerCombat";
import type { WeaponType } from "@/types";
import type { HUD } from "@/ui/HUD";
import type { VFXManager } from "./VFXManager";

interface ImpactFeel {
  time: TimeEffect;
  shake: { intensity: number; seconds: number };
}

const REFUSAL_MESSAGES: Partial<Record<ActionRefusal, string>> = {
  needsWand: "Necesitas el bastón",
  noPotions: "No quedan pociones: descansa para rellenarlas",
  fullHealth: "Ya tienes toda la vida",
  ultimateNotReady: "La definitiva aún no está cargada",
  noTarget: "No hay enemigos cerca para la definitiva",
};

const DRAW_SOUNDS: Record<WeaponType, SoundName> = {
  greatsword: "drawGreatsword",
  rapier: "drawRapier",
  wand: "drawWand",
};

/** Lo que se suma al golpe según de qué esté hecho el que lo recibe. */
const SUBSTANCE_SOUNDS: Record<Substance, SoundName | null> = {
  flesh: null,
  metal: "armorHit",
  stone: "stoneHit",
  ghost: "ghostHit",
};

/**
 * Traduce lo que ocurre en el combate a sensaciones: efectos, sonido, cámara, tiempo y mensajes.
 * Las intensidades están en GameConfig.feedback.
 */
export class CombatFeedback {
  constructor(
    private readonly vfx: VFXManager,
    private readonly audio: AudioManager,
    private readonly camera: CameraController,
    private readonly time: TimeController,
    private readonly hud: HUD,
  ) {}

  public handle(event: CombatEvent): void {
    const { vfx, audio, hud } = this;
    const { feedback, combat } = GameConfig;
    const { position, isHeavy } = event;

    switch (event.type) {
      case "swing":
        if (event.weapon === "greatsword") audio.play("swingGreatsword", { power: isHeavy ? 1 : 0.3 });
        else audio.play(event.attack?.isThrust ? "thrustRapier" : "swingRapier");
        break;
      case "dodge":
        audio.play("dodge");
        break;
      case "weaponSwitch":
        if (event.weapon) audio.play(DRAW_SOUNDS[event.weapon]);
        break;
      case "actionRefused": {
        audio.play(event.refusal === "exhausted" ? "breathless" : "refused");
        const text = event.refusal && REFUSAL_MESSAGES[event.refusal];
        if (text) hud.showMessage(text, "#cfc7b4");
        if (event.refusal === "exhausted") hud.deny("stamina");
        else if (event.refusal === "noPotions") hud.deny("potion");
        break;
      }
      case "spellCast":
        if (event.enemy) {
          vfx.playFlash(position, PARRYABLE, event.enemy.isBoss ? 0.5 : 0.9);
          // Los jefes suenan por su cuenta, en BossFeedback.
          if (!event.enemy.isBoss) audio.play("orbCast", { position });
          break;
        }
        if (event.spell) vfx.playFlash(position, SPELLS[event.spell].light, isHeavy ? 1.5 : 1);
        if (event.spell === "projectile") audio.play("arcane");
        else if (event.spell === "fire") audio.play("fireCast");
        break;
      case "fireExplosion":
        vfx.playImpact("fire", position);
        audio.play("explosion", { position });
        this.feel(feedback.heavyHit);
        break;
      case "lightningBolt":
        vfx.playLightning(position, event.target ?? position);
        audio.play("lightning");
        break;
      case "burnTick":
        vfx.playImpact("burn", position);
        audio.play("burn", { position });
        break;
      case "playerHealed":
        vfx.playImpact("heal", position);
        audio.play("heal");
        break;
      case "potionDrunk":
        vfx.playImpact("potion", position.add(new Vector3(0, 1, 0)));
        audio.play("potion");
        break;
      case "ultimateReady":
        audio.play("ultimateReady");
        break;
      case "ultimateStart":
        audio.play("ultimateStart");
        break;
      case "ultimateSlam":
        vfx.playImpact("ultimate", position.add(new Vector3(0, 0.6, 0)));
        audio.play("ultimateSlam");
        this.feel(feedback.ultimateHit);
        break;
      case "unparryableWarning":
        // Cada jefe tiene su propio aviso, que lanza BossFeedback.
        if (!event.enemy?.isBoss) audio.play("warning", { position, seconds: 0.6 });
        break;
      case "parryStart":
        audio.play("guard");
        break;
      case "enemyProtected":
        vfx.playImpact("protected", position);
        audio.play("protected", { position });
        break;
      case "enemyHit":
        this.playHit(event);
        if (event.weapon === "greatsword" && !event.spell) this.feel(isHeavy ? feedback.crushingHit : feedback.heavyHit);
        else this.feel(isHeavy ? feedback.heavyHit : feedback.lightHit);
        break;
      case "enemyCriticalHit":
        vfx.playImpact("critical", position);
        audio.play("critical");
        this.playSubstance(event);
        this.feel(feedback.criticalHit);
        hud.showMessage("Golpe crítico", "#ffd98a");
        break;
      case "parrySuccess":
        // Misma recompensa siempre; contra un coloso solo cambia cómo se siente.
        vfx.playImpact(event.enemy?.isMassive ? "heavyParry" : "parry", position);
        audio.play(event.enemy?.isMassive ? "heavyParry" : "parry");
        this.feel(event.enemy?.isMassive ? feedback.heavyParry : feedback.parry);
        hud.showMessage("¡Parry!", "#8fd8ff", combat.vulnerableSeconds);
        break;
      case "parryDeflect":
        vfx.playImpact("deflect", position);
        audio.play("deflect", { power: event.enemy?.isMassive ? 1 : 0 });
        this.feel(feedback.deflect);
        hud.showMessage("Desviado: otro parry rompe el combo", "#ffe0a0", 0.9);
        break;
      case "parryFailed":
        this.hurt(event);
        hud.showMessage("Parry fallido", "#d8a08a");
        break;
      case "unparryableHit":
        this.hurt(event);
        hud.showMessage("Ese ataque no admite parry", "#ff6b5e", 1.5);
        break;
      case "playerHit":
        this.hurt(event);
        break;
      case "playerDied":
        audio.play("playerDeath");
        break;
    }
  }

  /** La explosión y el rayo ya tienen su propio efecto; aquí solo se añade el del impacto. */
  private playHit(event: CombatEvent): void {
    const { position, isHeavy, spell, weapon, attack } = event;
    if (spell === "projectile") {
      this.vfx.playImpact("arcane", position);
      this.audio.play("arcaneHit", { position });
    } else if (!spell) {
      this.vfx.playImpact(weapon === "greatsword" ? "crush" : weapon === "rapier" ? "slash" : "hit", position);
      if (weapon === "greatsword") this.audio.play("hitHeavy", { position, power: isHeavy ? 1 : 0.2 });
      else this.audio.play(attack?.isThrust ? "hitThrust" : "hitLight", { position });
      this.playSubstance(event);
    }
  }

  private playSubstance({ enemy, position, isHeavy }: CombatEvent): void {
    const sound = enemy && SUBSTANCE_SOUNDS[enemy.substance];
    if (sound) this.audio.play(sound, { position, power: isHeavy ? 0.9 : 0.25 });
  }

  private hurt({ position, isHeavy }: CombatEvent): void {
    this.vfx.playImpact("hurt", position);
    this.audio.play("hurt", { power: isHeavy ? 1 : 0.3 });
    this.feel(isHeavy ? GameConfig.feedback.heavyHurt : GameConfig.feedback.lightHurt);
  }

  private feel({ time, shake }: ImpactFeel): void {
    this.time.trigger(time);
    this.camera.shake(shake.intensity, shake.seconds);
  }
}
