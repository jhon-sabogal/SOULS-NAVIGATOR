import { Vector3 } from "@babylonjs/core";
import type { AudioManager } from "@/audio/AudioManager";
import type { SoundName } from "@/audio/sounds";
import type { CameraController } from "@/camera/CameraController";
import { GameConfig } from "@/core/GameConfig";
import type { TimeController } from "@/core/TimeController";
import type { Boss, BossSignal } from "@/enemies/bosses/Boss";
import type { BossId } from "@/enemies/bosses/BossTypes";
import type { VFXManager } from "./VFXManager";

const VOICES = { swiftKnight: "swift", colossalKnight: "colossal" } as const satisfies Record<BossId, string>;

/** Suenan igual en los dos. */
const SHARED_SOUNDS: Partial<Record<BossSignal, SoundName>> = {
  dash: "bossDash",
  leap: "bossDash",
  fadeOut: "shadowOut",
  fadeIn: "shadowIn",
  landing: "groundHit",
  blade: "groundHit",
  pound: "groundHit",
  stomp: "groundHit",
  rift: "rift",
  quake: "quake",
  cataclysm: "cataclysm",
  releaseSpecial: "pierceRelease",
  transition: "corruption",
  burst: "burst",
  swordDrop: "swordDrop",
  collapse: "bossCollapse",
  vanish: "dissolve",
};

/** Acompaña cada momento de un jefe con sonido, cámara y destellos. La música va aparte. */
export class BossFeedback {
  constructor(
    private readonly vfx: VFXManager,
    private readonly audio: AudioManager,
    private readonly camera: CameraController,
    private readonly time: TimeController,
    private readonly getPlayerPosition: () => Vector3,
  ) {}

  public readonly handle = (boss: Boss, signal: BossSignal, position: Vector3): void => {
    const { audio, vfx } = this;
    const { feedback } = GameConfig;
    const voice = VOICES[boss.definition.id];
    const sound = signal === "leap" && boss.isMassive ? "colossalLeap" : SHARED_SOUNDS[signal];
    if (sound) audio.play(sound, { position, power: boss.isMassive ? 1 : 0 });

    switch (signal) {
      case "awaken":
        audio.play(`${voice}Awaken`, { position });
        break;
      case "breath":
        audio.play(`${voice}Breath`, { position });
        break;
      case "windup":
        this.playWindup(boss, position);
        break;
      case "swing":
        this.playSwing(boss, position);
        break;
      case "footstep":
        audio.play(`${voice}Step`, { position });
        if (boss.isMassive) this.shakeNear(position, feedback.bossStep);
        break;
      case "landing":
        this.shakeNear(position, feedback.bossStep);
        break;
      case "blade":
      case "pound":
      case "stomp":
      case "rift":
        this.shakeNear(position, feedback.bossSlam);
        break;
      case "spent":
        // La combinación ha terminado: se le oye recuperar el aliento.
        if (boss.isMassive) audio.play("colossalPant", { position });
        break;
      case "quake":
        this.shakeNear(position, feedback.bossBurst.shake);
        break;
      case "chargeSpecial":
        audio.play(boss.isMassive ? "cataclysmCharge" : "pierceCharge", {
          position,
          seconds: boss.attack.current?.windupSeconds,
        });
        break;
      case "cataclysm":
        vfx.playImpact("burst", position.add(new Vector3(0, 0.6, 0)));
        this.time.trigger(feedback.bossBurst.time);
        this.shakeNear(position, feedback.bossBurst.shake);
        break;
      case "burst":
        vfx.playImpact("burst", position.add(new Vector3(0, boss.height * 0.5, 0)));
        this.time.trigger(feedback.bossBurst.time);
        this.shakeNear(position, feedback.bossBurst.shake);
        break;
      case "death":
        audio.play(`${voice}Death`, { position });
        this.time.trigger(feedback.bossDeath.time);
        this.shakeNear(position, feedback.bossDeath.shake);
        break;
      case "collapse":
        if (boss.isMassive) this.shakeNear(position, feedback.bossSlam);
        break;
    }
  };

  /** Cada tipo de golpe se anuncia con su sonido, para reconocerlo sin mirar. */
  private playWindup({ currentStrike, attack, isMassive }: Boss, position: Vector3): void {
    if (!currentStrike) return;
    const options = { position, seconds: attack.current?.windupSeconds };
    const { orbSpeed, orbHover } = currentStrike.attack;
    if (orbSpeed) {
      this.audio.play(orbHover ? "bladesRise" : "knifeReady", options);
      return;
    }
    if (isMassive && currentStrike.tempo === "late") this.audio.play("greatHold", options);
    else if (isMassive && currentStrike.tempo === "quick") this.audio.play("greatSnatch", options);
    else if (isMassive) this.audio.play(currentStrike.impact ? "greatLift" : "greatDrag", options);
    else if (currentStrike.isKick) this.audio.play("kickReady", options);
    else this.audio.play(currentStrike.attack.isThrust ? "thrustReady" : "cutReady", options);
  }

  private playSwing({ currentStrike, isMassive }: Boss, position: Vector3): void {
    // El pisotón no mueve el arma: ya suena al caer.
    if (!currentStrike || (isMassive && currentStrike.isKick)) return;
    const { orbSpeed, orbHover } = currentStrike.attack;
    if (orbSpeed) {
      // Las suspendidas suenan al salir, una a una.
      if (!orbHover) this.audio.play("swiftThrow", { position });
      return;
    }
    if (isMassive) this.audio.play("colossalSwing", { position });
    else if (currentStrike.isKick) this.audio.play("swiftKick", { position });
    else this.audio.play(currentStrike.attack.isThrust ? "swiftThrust" : "swiftCut", { position });
  }

  /** Los golpes lejanos mueven menos la cámara. */
  private shakeNear(position: Vector3, { intensity, seconds }: { intensity: number; seconds: number }): void {
    const distance = Vector3.Distance(position, this.getPlayerPosition());
    this.camera.shake(intensity * Math.max(0.15, 1 - distance / 22), seconds);
  }
}
