import type { BossId, BossPhase } from "@/enemies/bosses/BossTypes";
import { GameConfig } from "@/core/GameConfig";

interface AudioGraph {
  context: AudioContext;
  output: AudioNode;
}

interface Note {
  type?: OscillatorType;
  /** Nota MIDI: 60 es el do central. */
  note: number;
  seconds: number;
  gain: number;
  attack?: number;
  /** Frecuencia de corte, para suavizar las ondas ricas en armónicos. */
  cutoff?: number;
  /** Desafinación en cents de una segunda voz, que engorda el sonido. */
  detune?: number;
}

/** Compás de 16 pasos; cada pista decide qué suena en cada uno. */
interface Track {
  stepSeconds: number;
  bars: number;
  play(step: number, bar: number, phase: BossPhase, player: Instruments): void;
}

/** Se programan las notas con esta antelación, para que un tirón no corte la música. */
const LOOKAHEAD_SECONDS = 0.25;
const SILENCE = 0.0001;

/** Instrumentos sintetizados; `time` es el instante de la nota en curso. */
class Instruments {
  public time = 0;
  private readonly noiseBuffer: AudioBuffer;

  constructor(
    private readonly context: AudioContext,
    private readonly output: AudioNode,
  ) {
    this.noiseBuffer = context.createBuffer(1, context.sampleRate, context.sampleRate);
    const samples = this.noiseBuffer.getChannelData(0);
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
  }

  public tone({ type = "sawtooth", note, seconds, gain, attack = 0.006, cutoff, detune }: Note): void {
    const { context, time } = this;
    let target: AudioNode = this.createEnvelope(seconds, gain, attack);
    if (cutoff) {
      const filter = context.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.setValueAtTime(cutoff, time);
      filter.frequency.exponentialRampToValueAtTime(Math.max(80, cutoff * 0.35), time + seconds);
      filter.connect(target);
      target = filter;
    }
    for (const cents of detune ? [-detune, detune] : [0]) {
      const oscillator = context.createOscillator();
      oscillator.type = type;
      oscillator.frequency.value = 440 * 2 ** ((note - 69) / 12);
      oscillator.detune.value = cents;
      oscillator.connect(target);
      oscillator.start(time);
      oscillator.stop(time + seconds);
    }
  }

  /** Bombo o timbal: un tono que cae en picado. */
  public drum(from: number, to: number, seconds: number, gain: number): void {
    const oscillator = this.context.createOscillator();
    oscillator.frequency.setValueAtTime(from, this.time);
    oscillator.frequency.exponentialRampToValueAtTime(to, this.time + seconds * 0.6);
    oscillator.connect(this.createEnvelope(seconds, gain, 0.003));
    oscillator.start(this.time);
    oscillator.stop(this.time + seconds);
  }

  /** Caja, platillos y golpes metálicos. */
  public hiss(type: BiquadFilterType, frequency: number, seconds: number, gain: number, attack = 0.002): void {
    const source = this.context.createBufferSource();
    source.buffer = this.noiseBuffer;
    source.loop = true;
    const filter = this.context.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = frequency;
    source.connect(filter).connect(this.createEnvelope(seconds, gain, attack));
    source.start(this.time, Math.random() * 0.8);
    source.stop(this.time + seconds);
  }

  private createEnvelope(seconds: number, gain: number, attack: number): GainNode {
    const envelope = this.context.createGain();
    envelope.gain.setValueAtTime(SILENCE, this.time);
    envelope.gain.exponentialRampToValueAtTime(gain, this.time + Math.min(attack, seconds * 0.8));
    envelope.gain.exponentialRampToValueAtTime(SILENCE, this.time + seconds);
    envelope.connect(this.output);
    return envelope;
  }
}

/** Re menor a 152 pulsaciones: cuerdas nerviosas, caja marcial y, en la segunda fase, una melodía urgente. */
const SWIFT_ROOTS = [38, 38, 34, 33, 38, 41, 43, 45];
const SWIFT_CHORDS = [[62, 65, 69], [62, 65, 69], [58, 62, 65], [57, 61, 64], [62, 65, 69], [60, 65, 69], [58, 62, 67], [57, 61, 64]];
const SWIFT_MELODY: Record<number, number> = {
  0: 81, 6: 80, 8: 81, 12: 77, 16: 74, 22: 76, 24: 77, 28: 81, 32: 82, 38: 81, 40: 79, 44: 77, 48: 76, 54: 77, 56: 73, 60: 76,
};

const SWIFT_TRACK: Track = {
  stepSeconds: 60 / 152 / 4,
  bars: 8,
  play(step, bar, phase, music) {
    const chord = SWIFT_CHORDS[bar];
    const root = SWIFT_ROOTS[bar];
    // Bajo a contratiempo, que empuja siempre hacia delante.
    if ([0, 3, 6, 8, 11, 14].includes(step)) {
      music.tone({ note: root, seconds: 0.2, gain: 0.2, cutoff: 900, detune: 6 });
    }
    // Cuerdas en semicorcheas.
    if (phase === 2 || step % 2 === 0) {
      const note = chord[[0, 1, 2, 1, 0, 2, 1, 2][step % 8]] + (step % 4 === 2 ? 12 : 0);
      music.tone({ note, seconds: 0.13, gain: step % 4 === 0 ? 0.085 : 0.055, cutoff: 3200, detune: 9 });
    }
    if (step === 0 || step === 6 || step === 10) music.drum(150, 46, 0.22, 0.5);
    if (step === 4 || step === 12) music.hiss("bandpass", 1900, 0.13, 0.26);
    if (phase === 2 && (step === 13 || step === 15 || step === 7)) music.hiss("bandpass", 2300, 0.07, 0.13);
    if (step % (phase === 2 ? 2 : 4) === 2 % (phase === 2 ? 2 : 4)) music.hiss("highpass", 8200, 0.045, 0.08);
    if (bar % 4 === 3 && step >= 10) music.drum(210 - step * 6, 80, 0.16, 0.3);
    if (step === 0) {
      for (const note of chord) music.tone({ note: note - 12, seconds: 1.5, gain: 0.032, attack: 0.25, cutoff: 1300, detune: 7 });
      if (bar % 4 === 0) music.hiss("highpass", 5200, 1.3, 0.15);
    }
    const melody = phase === 2 ? SWIFT_MELODY[(bar % 4) * 16 + step] : undefined;
    if (melody) music.tone({ note: melody, seconds: 0.5, gain: 0.075, attack: 0.02, cutoff: 4200, detune: 11 });
  },
};

/** Do menor a 72 pulsaciones: metales graves, timbales enormes y un coro que se suma en la segunda fase. */
const COLOSSAL_CHORDS = [[36, 43, 48, 51], [36, 43, 48, 51], [32, 39, 44, 48], [31, 38, 43, 47], [36, 43, 48, 51], [34, 41, 46, 49], [32, 39, 44, 48], [31, 38, 43, 50]];
const COLOSSAL_CHOIR = [72, 75, 72, 71, 79, 77, 75, 74];

const COLOSSAL_TRACK: Track = {
  stepSeconds: 60 / 72 / 4,
  bars: 8,
  play(step, bar, phase, music) {
    const chord = COLOSSAL_CHORDS[bar];
    if (step === 0) {
      for (const note of chord) music.tone({ note, seconds: 3, gain: 0.085, attack: 0.3, cutoff: 760, detune: 8 });
      music.tone({ type: "sine", note: chord[0] - 12, seconds: 3, gain: 0.26, attack: 0.05 });
    }
    // Llamada de los metales.
    if (step === 10 || (step === 14 && phase === 2)) {
      for (const note of chord.slice(1)) music.tone({ note, seconds: 0.7, gain: 0.07, attack: 0.04, cutoff: 1500, detune: 9 });
    }
    if (step === 0 || step === 10) music.drum(96, 30, 0.9, 0.85);
    if (step === 7 || step === 8) music.drum(120, 42, 0.5, 0.4);
    if (bar % 2 === 1 && step >= 12) music.drum(104 + step, 48, 0.36, 0.25 + (step - 12) * 0.09);
    if (step === 0 && bar % 4 === 0) music.hiss("lowpass", 1700, 2.4, 0.34);
    if (phase === 1) return;
    if (step % 4 === 0) music.drum(140, 40, 0.34, 0.42);
    // Yunque.
    if (step === 4 || step === 12) {
      for (const note of [79, 86, 91]) music.tone({ type: "triangle", note, seconds: 0.4, gain: 0.05 });
      music.hiss("bandpass", 3400, 0.1, 0.17);
    }
    if (step % 2 === 0) music.tone({ note: chord[0], seconds: 0.26, gain: 0.11, cutoff: 620, detune: 5 });
    if (step === 0) {
      for (const interval of [0, 7, 12]) {
        music.tone({ type: "triangle", note: COLOSSAL_CHOIR[bar] - 12 + interval, seconds: 3.1, gain: 0.05, attack: 0.7, detune: 14 });
      }
    }
  },
};

const TRACKS: Record<BossId, Track> = { swiftKnight: SWIFT_TRACK, colossalKnight: COLOSSAL_TRACK };

/**
 * Música de cada jefe, compuesta sobre la marcha. Se aparta cuando preparan un ataque especial, para
 * que su aviso se oiga siempre, y suena apagada durante el cambio de fase.
 */
export class BossMusic {
  private track: Track | null = null;
  private phase: BossPhase = 1;
  private step = 0;
  private nextTime = 0;
  private session: { instruments: Instruments; volume: GainNode; filter: BiquadFilterNode; context: AudioContext } | null = null;

  constructor(private readonly getGraph: () => AudioGraph | null) {}

  public start(boss: BossId): void {
    this.stop(0.2);
    this.track = TRACKS[boss];
    this.phase = 1;
    this.step = 0;
  }

  /** La segunda fase suena más llena, y empieza en un compás nuevo. */
  public setPhase(phase: BossPhase): void {
    this.phase = phase;
    this.step = 0;
  }

  /** Baja el volumen un momento. */
  public duck(seconds: number): void {
    if (!this.session) return;
    const { volume, context } = this.session;
    const { musicVolume, duckRatio } = GameConfig.audio;
    const now = context.currentTime;
    volume.gain.cancelScheduledValues(now);
    volume.gain.setTargetAtTime(musicVolume * duckRatio, now, 0.06);
    volume.gain.setTargetAtTime(musicVolume, now + seconds, 0.35);
  }

  /** Como si sonara bajo tierra. */
  public setMuffled(isMuffled: boolean): void {
    if (!this.session) return;
    const { filter, context } = this.session;
    filter.frequency.cancelScheduledValues(context.currentTime);
    filter.frequency.setTargetAtTime(isMuffled ? 260 : 18000, context.currentTime, isMuffled ? 0.15 : 0.08);
  }

  public stop(fadeSeconds: number): void {
    this.track = null;
    if (!this.session) return;
    const { volume, context } = this.session;
    const now = context.currentTime;
    volume.gain.cancelScheduledValues(now);
    volume.gain.setTargetAtTime(0, now, Math.max(0.02, fadeSeconds / 4));
    setTimeout(() => volume.disconnect(), (fadeSeconds * 2 + 1) * 1000);
    this.session = null;
  }

  /** Programa las notas que vienen; hay que llamarlo en cada fotograma. */
  public update(): void {
    if (!this.track) return;
    const graph = this.getGraph();
    if (!graph) return;
    this.session ??= this.open(graph);
    const { instruments, context } = this.session;
    // Tras una pausa larga se sigue desde ahora, en lugar de tocar de golpe lo atrasado.
    if (this.nextTime < context.currentTime) this.nextTime = context.currentTime + 0.05;
    const { stepSeconds, bars } = this.track;
    while (this.nextTime < context.currentTime + LOOKAHEAD_SECONDS) {
      instruments.time = this.nextTime;
      this.track.play(this.step % 16, Math.floor(this.step / 16) % bars, this.phase, instruments);
      this.step++;
      this.nextTime += stepSeconds;
    }
  }

  private open({ context, output }: AudioGraph): NonNullable<BossMusic["session"]> {
    const volume = context.createGain();
    volume.gain.setValueAtTime(0, context.currentTime);
    volume.gain.setTargetAtTime(GameConfig.audio.musicVolume, context.currentTime, 0.25);
    const filter = context.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 18000;
    filter.connect(volume).connect(output);
    this.nextTime = context.currentTime + 0.1;
    return { instruments: new Instruments(context, filter), volume, filter, context };
  }
}
