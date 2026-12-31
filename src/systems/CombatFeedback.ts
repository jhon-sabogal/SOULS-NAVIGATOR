import { Vector3 } from "@babylonjs/core";
import type { CameraController } from "@/camera/CameraController";
import type { CombatEvent } from "@/combat/CombatEvents";
import { GameConfig } from "@/core/GameConfig";
import type { TimeController, TimeEffect } from "@/core/TimeController";
import type { ActionRefusal } from "@/player/PlayerCombat";
import type { HUD } from "@/ui/HUD";
import type { AudioManager } from "./AudioManager";
import type { VFXManager } from "./VFXManager";

interface ImpactFeel {
  time: TimeEffect;
  shake: { intensity: number; seconds: number };
}

const REFUSAL_MESSAGES: Partial<Record<ActionRefusal, string>> = {
  needsWand: "Necesitas la varita (3)",
  noPotions: "No quedan pociones: descansa para rellenarlas",
  fullHealth: "Ya tienes toda la vida",
  ultimateNotReady: "La definitiva aún no está cargada",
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
        if (event.enemy?.isBoss) audio.play(event.enemy.isMassive ? "colossalSwing" : "bladeSwing");
        else audio.play(isHeavy ? "swingHeavy" : "swingLight");
        break;
      case "dodge":
        audio.play("dodge");
        break;
      case "weaponSwitch":
        audio.play("switch");
        break;
      case "actionRefused": {
        audio.play("refused");
        const text = event.refusal && REFUSAL_MESSAGES[event.refusal];
        if (text) hud.showMessage(text, "#cfc7b4");
        break;
      }
      case "spellCast":
        if (event.spell === "projectile") audio.play("arcane");
        else if (event.spell === "fire") audio.play("fireCast");
        break;
      case "fireExplosion":
        vfx.playImpact("fire", position);
        audio.play("explosion");
        this.feel(feedback.heavyHit);
        break;
      case "lightningBolt":
        vfx.playLightning(position, event.target ?? position);
        audio.play("lightning");
        break;
      case "burnTick":
        vfx.playImpact("burn", position);
        audio.play("burn");
        break;
      case "playerHealed":
        vfx.playImpact("heal", position);
        audio.play("heal");
        break;
      case "potionDrunk":
        vfx.playImpact("heal", position.add(new Vector3(0, 1, 0)));
        audio.play("potion");
        break;
      case "ultimateReady":
        audio.play("ultimateReady");
        hud.showMessage("Definitiva lista (R)", "#ffd35c", 1.5);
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
        if (!event.enemy?.isBoss) audio.play("warning");
        break;
      case "enemyProtected":
        vfx.playImpact("protected", position);
        audio.play("protected");
        break;
      case "enemyHit":
        this.playHit(event);
        this.feel(isHeavy ? feedback.heavyHit : feedback.lightHit);
        break;
      case "enemyCriticalHit":
        vfx.playImpact("critical", position);
        audio.play("critical");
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
      case "enemyDied":
        if (!event.enemy?.isBoss) audio.play("enemyDeath");
        break;
      case "playerDied":
        audio.play("playerDeath");
        hud.showMessage("Has muerto", "#c23b3b", combat.playerRespawnSeconds);
        break;
    }
  }

  /** La explosión y el rayo ya tienen su propio efecto; aquí solo se añade el del impacto. */
  private playHit({ position, isHeavy, spell }: CombatEvent): void {
    if (spell === "projectile") {
      this.vfx.playImpact("arcane", position);
      this.audio.play("arcaneHit");
    } else if (!spell) {
      this.vfx.playImpact("hit", position);
      this.audio.play(isHeavy ? "hitHeavy" : "hitLight");
    }
  }

  private hurt({ position, isHeavy }: CombatEvent): void {
    this.vfx.playImpact("hurt", position);
    this.audio.play("hurt");
    this.feel(isHeavy ? GameConfig.feedback.heavyHurt : GameConfig.feedback.lightHurt);
  }

  private feel({ time, shake }: ImpactFeel): void {
    this.time.trigger(time);
    this.camera.shake(shake.intensity, shake.seconds);
  }
}
