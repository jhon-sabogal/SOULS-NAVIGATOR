import { Vector3 } from "@babylonjs/core";
import type { AudioManager } from "@/audio/AudioManager";
import type { CameraController } from "@/camera/CameraController";
import { GameConfig } from "@/core/GameConfig";
import type { Enemy, EnemySignal } from "@/enemies/Enemy";

/** Acompaña lo que hacen los enemigos comunes con su voz, sus pasos y el temblor de sus golpes. */
export class EnemyFeedback {
  constructor(
    private readonly audio: AudioManager,
    private readonly camera: CameraController,
    private readonly getPlayerPosition: () => Vector3,
  ) {}

  public readonly handle = (enemy: Enemy, signal: EnemySignal, position: Vector3, power: number): void => {
    const { audio } = this;
    const { type } = enemy;
    switch (signal) {
      case "notice":
        audio.play(`${type}Notice`, { position });
        break;
      case "breath":
        audio.play(`${type}Breath`, { position });
        break;
      case "footstep":
        // El espectro flota.
        if (type !== "spectre") audio.play(`${type}Step`, { position });
        break;
      case "hop":
        audio.play("enemyHop", { position, power });
        break;
      case "windup":
        audio.play(`${type}Windup`, { position, seconds: enemy.attack.current?.windupSeconds });
        break;
      case "swing":
        audio.play(`${type}Swing`, { position });
        break;
      case "impact":
        audio.play("groundImpact", { position, power });
        this.shakeNear(position, power);
        break;
      case "death":
        audio.play(`${type}Death`, { position });
        break;
      case "collapse":
        if (type !== "spectre") audio.play("bodyThud", { position, power });
        break;
    }
  };

  /** Los golpes lejanos no mueven la cámara. */
  private shakeNear(position: Vector3, power: number): void {
    const { intensity, seconds, reach } = GameConfig.feedback.enemyImpact;
    const closeness = 1 - Vector3.Distance(position, this.getPlayerPosition()) / reach;
    if (closeness > 0) this.camera.shake(intensity * power * closeness, seconds);
  }
}
