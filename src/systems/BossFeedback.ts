import { Vector3 } from "@babylonjs/core";
import type { CameraController } from "@/camera/CameraController";
import { GameConfig } from "@/core/GameConfig";
import type { TimeController } from "@/core/TimeController";
import type { Boss, BossSignal } from "@/enemies/bosses/Boss";
import type { AudioManager, SoundName } from "./AudioManager";
import type { BossMusic } from "./BossMusic";
import type { VFXManager } from "./VFXManager";

const SHARED_SOUNDS: Partial<Record<BossSignal, SoundName>> = {
  awaken: "bossAwaken",
  dash: "bossDash",
  leap: "bossDash",
  landing: "groundHit",
  blade: "groundHit",
  pound: "groundHit",
  stomp: "groundHit",
  cataclysm: "cataclysm",
  releaseSpecial: "pierceRelease",
  transition: "corruption",
  burst: "burst",
  death: "bossDeath",
  swordDrop: "swordDrop",
  collapse: "bodyFall",
  vanish: "victory",
};

/** Acompaña cada momento de un jefe con sonido, música, cámara y destellos. */
export class BossFeedback {
  constructor(
    private readonly vfx: VFXManager,
    private readonly audio: AudioManager,
    private readonly music: BossMusic,
    private readonly camera: CameraController,
    private readonly time: TimeController,
    private readonly getPlayerPosition: () => Vector3,
  ) {}

  public readonly handle = (boss: Boss, signal: BossSignal, position: Vector3): void => {
    const { audio, music, vfx } = this;
    const { feedback } = GameConfig;
    const sound = SHARED_SOUNDS[signal];
    if (sound) audio.play(sound);

    switch (signal) {
      case "awaken":
        music.start(boss.definition.id);
        break;
      case "footstep":
        audio.play(boss.isMassive ? "heavyStep" : "armorStep");
        if (boss.isMassive) this.shakeNear(position, feedback.bossStep);
        break;
      case "landing":
        this.shakeNear(position, feedback.bossStep);
        break;
      case "blade":
      case "pound":
      case "stomp":
        this.shakeNear(position, feedback.bossSlam);
        break;
      case "chargeSpecial":
        audio.play(boss.isMassive ? "cataclysmCharge" : "pierceCharge");
        music.duck(boss.attack.current?.windupSeconds ?? 1);
        break;
      case "cataclysm":
        vfx.playImpact("burst", position.add(new Vector3(0, 0.6, 0)));
        this.time.trigger(feedback.bossBurst.time);
        this.shakeNear(position, feedback.bossBurst.shake);
        break;
      case "transition":
        music.setMuffled(true);
        break;
      case "burst":
        vfx.playImpact("burst", position.add(new Vector3(0, boss.height * 0.5, 0)));
        this.time.trigger(feedback.bossBurst.time);
        this.shakeNear(position, feedback.bossBurst.shake);
        break;
      case "phaseTwo":
        music.setMuffled(false);
        music.setPhase(2);
        break;
      case "death":
        music.stop(2.5);
        this.time.trigger(feedback.bossDeath.time);
        this.shakeNear(position, feedback.bossDeath.shake);
        break;
      case "collapse":
        if (boss.isMassive) this.shakeNear(position, feedback.bossSlam);
        break;
    }
  };

  /** Los golpes lejanos mueven menos la cámara. */
  private shakeNear(position: Vector3, { intensity, seconds }: { intensity: number; seconds: number }): void {
    const distance = Vector3.Distance(position, this.getPlayerPosition());
    this.camera.shake(intensity * Math.max(0.15, 1 - distance / 22), seconds);
  }
}
