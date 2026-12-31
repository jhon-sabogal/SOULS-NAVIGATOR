import { Vector3 } from "@babylonjs/core";
import { GameConfig } from "@/core/GameConfig";
import { type AudioGraph, createAudioGraph } from "./AudioGraph";
import type { Sound } from "./sounds/Sound";
import { type SoundName, SOUNDS } from "./sounds";
import { Synth } from "./Synth";

export interface Volumes {
  master: number;
  music: number;
  effects: number;
  ambience: number;
}

export interface PlayOptions {
  /** De dónde sale; sin él se oye igual en todas partes. */
  position?: Vector3;
  /** De 0 a 1: fuerza del golpe o peso del que pisa. */
  power?: number;
  /** Lo que dura la preparación a la que acompaña. */
  seconds?: number;
}

/** Ganancia de cada canal con su control al máximo. */
const CHANNEL_LEVELS = { music: 1.7, effects: 1.6, ambience: 1.5 } as const;
const DEFAULT_REACH = 34;
/** El mismo sonido no se repite antes de esto: varios golpes a la vez no se suman. */
const REPEAT_SECONDS = 0.035;

/**
 * Contexto de audio, volúmenes y efectos sueltos. Todo se sintetiza al momento, sin archivos; la
 * música la lleva MusicDirector y los fondos de cada lugar, Ambience, sobre la misma mesa de mezclas.
 */
export class AudioManager {
  private context: AudioContext | null = null;
  private mixer: AudioGraph | null = null;
  private synth: Synth | null = null;
  private volumes: Volumes = { master: 1, music: 1, effects: 1, ambience: 1 };
  private readonly listener = Vector3.Zero();
  /** Hacia la derecha de la cámara. */
  private readonly right = new Vector3(1, 0, 0);
  private readonly lastPlayed = new Map<SoundName, number>();

  constructor() {
    // El navegador solo permite audio tras una acción del usuario.
    window.addEventListener("pointerdown", this.unlock);
    window.addEventListener("keydown", this.unlock);
    document.addEventListener("visibilitychange", this.handleVisibility);
  }

  /** Mesa de mezclas; null mientras el navegador no deje sonar nada. */
  public get graph(): AudioGraph | null {
    return this.context?.state === "running" ? this.mixer : null;
  }

  public setVolumes(volumes: Volumes): void {
    this.volumes = volumes;
    this.applyVolumes();
  }

  /** Desde dónde se oye y qué queda a la derecha. */
  public setListener(position: Vector3, right: Vector3): void {
    this.listener.copyFrom(position);
    this.right.copyFrom(right);
  }

  public play(name: SoundName, { position, power = 0.5, seconds = 0.5 }: PlayOptions = {}): void {
    // Con el audio detenido los sonidos se acumularían y sonarían todos juntos al reanudar.
    const { graph, synth } = this;
    if (!graph || !synth) return;
    const now = graph.context.currentTime;
    if (now - (this.lastPlayed.get(name) ?? -1) < REPEAT_SECONDS) return;
    const sound: Sound = SOUNDS[name];
    const channel = graph.channels[sound.channel ?? "effects"];
    const output = position ? this.place(graph, channel, position, sound.reach ?? DEFAULT_REACH) : channel;
    if (!output) return;
    this.lastPlayed.set(name, now);
    if (sound.ducksMusic) this.duckMusic(graph, seconds);
    synth.output = output;
    sound.play(synth, { pitch: 0.94 + Math.random() * 0.12, power, seconds });
  }

  /** De -1 (izquierda) a 1 (derecha) para algo que está en `offset` respecto al oyente. */
  public getPan(offset: Vector3, distance: number): number {
    const side = Vector3.Dot(offset, this.right) / Math.max(1, distance);
    // Pegado al oyente no queda a ningún lado.
    return Math.min(1, Math.max(-1, side * 0.75 * Math.min(1, distance / 5)));
  }

  public dispose(): void {
    window.removeEventListener("pointerdown", this.unlock);
    window.removeEventListener("keydown", this.unlock);
    document.removeEventListener("visibilitychange", this.handleVisibility);
    void this.context?.close();
    this.context = null;
  }

  /** Activa el audio; debe llamarse durante una acción del usuario (también un botón del mando). */
  public readonly unlock = (): void => {
    if (!this.context) {
      this.context = new AudioContext();
      this.mixer = createAudioGraph(this.context);
      this.synth = new Synth(this.context, this.mixer.noise, this.mixer.channels.effects);
      this.applyVolumes();
    }
    if (document.hidden || this.context.state !== "suspended") return;
    // Puede rechazarse si el gesto no cuenta como válido; se reintenta en el siguiente.
    this.context.resume().catch(() => undefined);
  };

  /** Con la pestaña oculta el juego se detiene, y el mar y el viento también. */
  private readonly handleVisibility = (): void => {
    if (!this.context) return;
    if (document.hidden) void this.context.suspend();
    else this.unlock();
  };

  private applyVolumes(): void {
    const { mixer, volumes } = this;
    if (!mixer) return;
    const now = mixer.context.currentTime;
    const set = ({ gain }: GainNode, volume: number, level: number): void => {
      // El oído no es lineal: al cuadrado, medio control suena a la mitad.
      gain.setTargetAtTime(volume ** 2 * level, now, 0.03);
    };
    set(mixer.master, volumes.master, 1);
    set(mixer.channels.music, volumes.music, CHANNEL_LEVELS.music);
    set(mixer.musicHall, volumes.music, CHANNEL_LEVELS.music);
    set(mixer.channels.effects, volumes.effects, CHANNEL_LEVELS.effects);
    set(mixer.channels.ambience, volumes.ambience, CHANNEL_LEVELS.ambience);
  }

  private duckMusic({ context, ducks }: AudioGraph, seconds: number): void {
    const now = context.currentTime;
    for (const { gain } of ducks) {
      gain.cancelScheduledValues(now);
      gain.setTargetAtTime(GameConfig.audio.duckRatio, now, 0.04);
      gain.setTargetAtTime(1, now + seconds, 0.35);
    }
  }

  /** Salida que suena desde un punto: más baja, más apagada y a un lado. Null si queda fuera del alcance. */
  private place({ context }: AudioGraph, channel: AudioNode, position: Vector3, reach: number): AudioNode | null {
    const offset = position.subtract(this.listener);
    const distance = offset.length();
    if (distance >= reach) return null;
    const closeness = 1 - distance / reach;
    const gain = context.createGain();
    gain.gain.value = closeness ** 2;
    // El aire se come los agudos de lo que está lejos.
    const air = context.createBiquadFilter();
    air.type = "lowpass";
    air.Q.value = 0.3;
    air.frequency.value = 700 + 17000 * closeness ** 2;
    const panner = context.createStereoPanner();
    panner.pan.value = this.getPan(offset, distance);
    gain.connect(air).connect(panner).connect(channel);
    return gain;
  }
}
