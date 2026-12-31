import type { CameraController } from "@/camera/CameraController";
import type { CombatEvent } from "@/combat/CombatSystem";
import { GameConfig } from "@/core/GameConfig";
import type { TimeController, TimeEffect } from "@/core/TimeController";
import type { HUD } from "@/ui/HUD";
import type { AudioManager } from "./AudioManager";
import type { VFXManager } from "./VFXManager";

interface ImpactFeel {
  time: TimeEffect;
  shake: { intensity: number; seconds: number };
}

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
        audio.play(isHeavy ? "swingHeavy" : "swingLight");
        break;
      case "dodge":
        audio.play("dodge");
        break;
      case "unparryableWarning":
        audio.play("warning");
        break;
      case "enemyHit":
        vfx.playImpact("hit", position);
        audio.play(isHeavy ? "hitHeavy" : "hitLight");
        this.feel(isHeavy ? feedback.heavyHit : feedback.lightHit);
        break;
      case "enemyCriticalHit":
        vfx.playImpact("critical", position);
        audio.play("critical");
        this.feel(feedback.criticalHit);
        hud.showMessage("Golpe crítico", "#ffd98a");
        break;
      case "parrySuccess":
        vfx.playImpact("parry", position);
        audio.play("parry");
        this.feel(feedback.parry);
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
        audio.play("enemyDeath");
        hud.showMessage("Enemigo derrotado", "#ffd98a", 2.5);
        break;
      case "playerDied":
        audio.play("playerDeath");
        hud.showMessage("Has muerto", "#c23b3b", combat.playerRespawnSeconds);
        break;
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
