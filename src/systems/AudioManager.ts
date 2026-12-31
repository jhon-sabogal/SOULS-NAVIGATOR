import { GameConfig } from "@/core/GameConfig";

export type SoundName =
  | "swingLight"
  | "swingHeavy"
  | "dodge"
  | "hitLight"
  | "hitHeavy"
  | "critical"
  | "parry"
  | "hurt"
  | "warning"
  | "switch"
  | "refused"
  | "arcane"
  | "arcaneHit"
  | "fireCast"
  | "explosion"
  | "burn"
  | "lightning"
  | "heal"
  | "potion"
  | "rest"
  | "levelUp"
  | "experience"
  | "ultimateReady"
  | "ultimateStart"
  | "ultimateSlam"
  | "enemyDeath"
  | "playerDeath";

interface ToneOptions {
  type?: OscillatorType;
  from: number;
  to?: number;
  seconds: number;
  gain: number;
}

interface NoiseOptions {
  filter: BiquadFilterType;
  from: number;
  to: number;
  q?: number;
  seconds: number;
  gain: number;
  /** Segundos hasta el volumen máximo; casi 0 para golpes secos. */
  attack?: number;
}

const SILENCE = 0.0001;

/**
 * Sonidos provisionales sintetizados con Web Audio, sin archivos.
 * Etapas posteriores: grabaciones definitivas, música y ambiente desde public/sounds.
 */
export class AudioManager {
  private context: AudioContext | null = null;
  private output: AudioNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  constructor() {
    // El navegador solo permite audio tras una acción del usuario.
    window.addEventListener("pointerdown", this.unlock);
    window.addEventListener("keydown", this.unlock);
  }

  public play(name: SoundName): void {
    // En pausa los sonidos se acumularían y sonarían todos juntos al reanudar.
    if (this.context?.state !== "running") return;
    // Pequeña variación de tono para que los golpes repetidos no suenen idénticos.
    const pitch = 0.94 + Math.random() * 0.12;
    switch (name) {
      case "swingLight":
        this.noise({ filter: "bandpass", from: 600 * pitch, to: 1900 * pitch, q: 1.2, seconds: 0.2, gain: 0.7, attack: 0.06 });
        break;
      case "swingHeavy":
        this.noise({ filter: "bandpass", from: 280 * pitch, to: 1100 * pitch, q: 1.1, seconds: 0.32, gain: 0.95, attack: 0.09 });
        break;
      case "dodge":
        this.noise({ filter: "lowpass", from: 900 * pitch, to: 250, seconds: 0.35, gain: 0.6, attack: 0.08 });
        break;
      case "hitLight":
        this.noise({ filter: "lowpass", from: 2600, to: 300, seconds: 0.11, gain: 0.5 });
        this.tone({ from: 190 * pitch, to: 60, seconds: 0.16, gain: 0.55 });
        break;
      case "hitHeavy":
        this.noise({ filter: "lowpass", from: 2000, to: 150, seconds: 0.2, gain: 0.65 });
        this.tone({ from: 140 * pitch, to: 38, seconds: 0.3, gain: 0.8 });
        break;
      case "critical":
        this.noise({ filter: "lowpass", from: 3800, to: 200, seconds: 0.22, gain: 0.65 });
        this.tone({ from: 160 * pitch, to: 36, seconds: 0.35, gain: 0.8 });
        this.tone({ type: "triangle", from: 740 * pitch, to: 520, seconds: 0.28, gain: 0.2 });
        break;
      case "parry":
        this.playClang(pitch);
        break;
      case "hurt":
        this.noise({ filter: "lowpass", from: 1000, to: 140, seconds: 0.2, gain: 0.55 });
        this.tone({ type: "triangle", from: 120 * pitch, to: 42, seconds: 0.3, gain: 0.7 });
        break;
      case "warning":
        // Dos notas casi iguales: el batido suena a peligro.
        this.tone({ type: "sawtooth", from: 196, to: 262, seconds: 0.55, gain: 0.2 });
        this.tone({ type: "sawtooth", from: 208, to: 277, seconds: 0.55, gain: 0.2 });
        break;
      case "switch":
        this.noise({ filter: "highpass", from: 2500, to: 5200, seconds: 0.12, gain: 0.25, attack: 0.03 });
        this.tone({ type: "triangle", from: 620 * pitch, to: 880, seconds: 0.12, gain: 0.12 });
        break;
      case "refused":
        this.tone({ type: "square", from: 150, to: 110, seconds: 0.12, gain: 0.1 });
        break;
      case "arcane":
        this.tone({ from: 920 * pitch, to: 380, seconds: 0.22, gain: 0.25 });
        this.noise({ filter: "bandpass", from: 2400, to: 900, q: 2, seconds: 0.2, gain: 0.35, attack: 0.02 });
        break;
      case "arcaneHit":
        this.tone({ type: "triangle", from: 520 * pitch, to: 130, seconds: 0.2, gain: 0.4 });
        this.noise({ filter: "lowpass", from: 3000, to: 400, seconds: 0.12, gain: 0.35 });
        break;
      case "fireCast":
        this.noise({ filter: "bandpass", from: 300, to: 1300 * pitch, q: 0.8, seconds: 0.45, gain: 0.8, attack: 0.08 });
        break;
      case "explosion":
        this.noise({ filter: "lowpass", from: 1900, to: 90, seconds: 0.7, gain: 0.95 });
        this.tone({ from: 110 * pitch, to: 32, seconds: 0.55, gain: 0.85 });
        break;
      case "burn":
        this.noise({ filter: "highpass", from: 1800, to: 3200, seconds: 0.16, gain: 0.16, attack: 0.03 });
        break;
      case "lightning":
        this.noise({ filter: "highpass", from: 6000, to: 900, seconds: 0.28, gain: 0.7 });
        this.tone({ type: "sawtooth", from: 1500 * pitch, to: 70, seconds: 0.25, gain: 0.3 });
        break;
      case "heal":
        this.tone({ from: 392, to: 523, seconds: 0.7, gain: 0.25 });
        this.tone({ from: 587, to: 784, seconds: 0.9, gain: 0.2 });
        break;
      case "potion":
        this.tone({ from: 320, to: 560, seconds: 0.18, gain: 0.25 });
        this.tone({ from: 440, to: 660, seconds: 0.6, gain: 0.2 });
        break;
      case "rest":
        this.noise({ filter: "lowpass", from: 500, to: 1600, seconds: 0.9, gain: 0.3, attack: 0.3 });
        this.tone({ from: 262, to: 330, seconds: 1.2, gain: 0.22 });
        break;
      case "levelUp":
        this.tone({ type: "triangle", from: 392, seconds: 0.4, gain: 0.22 });
        this.tone({ type: "triangle", from: 587, seconds: 0.7, gain: 0.2 });
        this.tone({ type: "triangle", from: 784, seconds: 1, gain: 0.18 });
        break;
      case "experience":
        this.tone({ from: 660, to: 990, seconds: 0.45, gain: 0.22 });
        break;
      case "ultimateReady":
        this.tone({ type: "triangle", from: 523, seconds: 0.5, gain: 0.22 });
        this.tone({ type: "triangle", from: 784, seconds: 0.8, gain: 0.2 });
        break;
      case "ultimateStart":
        this.tone({ type: "sawtooth", from: 90, to: 420, seconds: 0.7, gain: 0.25 });
        this.noise({ filter: "bandpass", from: 200, to: 2600, q: 1, seconds: 0.7, gain: 0.5, attack: 0.5 });
        break;
      case "ultimateSlam":
        this.noise({ filter: "lowpass", from: 2400, to: 60, seconds: 1, gain: 1 });
        this.tone({ from: 95, to: 26, seconds: 0.9, gain: 1 });
        break;
      case "enemyDeath":
        this.tone({ type: "triangle", from: 260, to: 50, seconds: 0.9, gain: 0.45 });
        this.noise({ filter: "lowpass", from: 900, to: 80, seconds: 0.7, gain: 0.35 });
        break;
      case "playerDeath":
        this.tone({ from: 150, to: 34, seconds: 1.6, gain: 0.6 });
        this.tone({ type: "triangle", from: 223, to: 52, seconds: 1.4, gain: 0.25 });
        break;
    }
  }

  public dispose(): void {
    window.removeEventListener("pointerdown", this.unlock);
    window.removeEventListener("keydown", this.unlock);
    void this.context?.close();
    this.context = null;
  }

  /** Activa el audio; debe llamarse durante una acción del usuario (también un botón del mando). */
  public readonly unlock = (): void => {
    if (!this.context) this.createContext();
    if (this.context?.state === "suspended") {
      // Puede rechazarse si el gesto no cuenta como válido; se reintenta en el siguiente.
      this.context.resume().catch(() => undefined);
    }
  };

  private createContext(): void {
    const context = new AudioContext();
    const volume = context.createGain();
    volume.gain.value = GameConfig.audio.masterVolume;
    // Evita la distorsión cuando coinciden varios sonidos.
    const limiter = context.createDynamicsCompressor();
    volume.connect(limiter).connect(context.destination);

    const buffer = context.createBuffer(1, context.sampleRate, context.sampleRate);
    const samples = buffer.getChannelData(0);
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;

    this.context = context;
    this.output = volume;
    this.noiseBuffer = buffer;
  }

  /** Choque metálico: parciales inarmónicos que se apagan a distinto ritmo. */
  private playClang(pitch: number): void {
    const base = 1180 * pitch;
    const partials = [
      [1, 0.9, 0.3],
      [1.48, 0.7, 0.22],
      [2.09, 0.5, 0.18],
      [2.76, 0.35, 0.14],
      [3.93, 0.2, 0.1],
    ];
    for (const [ratio, seconds, gain] of partials) {
      this.tone({ from: base * ratio, seconds, gain });
    }
    this.noise({ filter: "highpass", from: 5000, to: 3000, seconds: 0.07, gain: 0.5 });
    this.tone({ from: 170, to: 55, seconds: 0.16, gain: 0.5 });
  }

  private tone({ type = "sine", from, to = from, seconds, gain }: ToneOptions): void {
    const { context, output } = this;
    if (!context || !output) return;
    const start = context.currentTime;
    const oscillator = context.createOscillator();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(from, start);
    oscillator.frequency.exponentialRampToValueAtTime(to, start + seconds);
    oscillator.connect(this.createEnvelope(context, output, start, seconds, gain, 0.003));
    oscillator.start(start);
    oscillator.stop(start + seconds);
  }

  private noise({ filter, from, to, q = 0.7, seconds, gain, attack = 0.002 }: NoiseOptions): void {
    const { context, output, noiseBuffer } = this;
    if (!context || !output || !noiseBuffer) return;
    const start = context.currentTime;
    const source = context.createBufferSource();
    source.buffer = noiseBuffer;
    source.loop = true;
    const shape = context.createBiquadFilter();
    shape.type = filter;
    shape.Q.value = q;
    shape.frequency.setValueAtTime(from, start);
    shape.frequency.exponentialRampToValueAtTime(to, start + seconds);
    source.connect(shape).connect(this.createEnvelope(context, output, start, seconds, gain, attack));
    source.start(start, Math.random());
    source.stop(start + seconds);
  }

  private createEnvelope(
    context: AudioContext,
    output: AudioNode,
    start: number,
    seconds: number,
    gain: number,
    attack: number,
  ): GainNode {
    const envelope = context.createGain();
    envelope.gain.setValueAtTime(SILENCE, start);
    envelope.gain.exponentialRampToValueAtTime(gain, start + attack);
    envelope.gain.exponentialRampToValueAtTime(SILENCE, start + seconds);
    envelope.connect(output);
    return envelope;
  }
}
