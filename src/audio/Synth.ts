interface ToneOptions {
  type?: OscillatorType;
  from: number;
  to?: number;
  seconds: number;
  gain: number;
  /** Segundos hasta el volumen máximo; casi 0 para golpes secos. */
  attack?: number;
  /** Segundos de espera antes de sonar. */
  delay?: number;
}

interface NoiseOptions {
  filter: BiquadFilterType;
  from: number;
  to?: number;
  q?: number;
  seconds: number;
  gain: number;
  attack?: number;
  delay?: number;
}

interface VoiceOptions {
  from: number;
  to: number;
  /** Resonancia al empezar y al terminar: más aguda cuanto más abierta la boca. */
  mouth: readonly [number, number];
  seconds: number;
  gain: number;
  attack?: number;
  delay?: number;
  /** 0 es una voz limpia; 0,3, un gruñido. */
  rough?: number;
}

const SILENCE = 0.0001;

/** Tonos y ruidos con los que se construyen los efectos y el ambiente, sin archivos de sonido. */
export class Synth {
  constructor(
    private readonly context: BaseAudioContext,
    private readonly noiseBuffer: AudioBuffer,
    /** A dónde va lo que suene; se puede cambiar de un sonido a otro. */
    public output: AudioNode,
  ) {}

  public tone({ type = "sine", from, to = from, seconds, gain, attack = 0.003, delay = 0 }: ToneOptions): void {
    const start = this.context.currentTime + delay;
    const oscillator = this.context.createOscillator();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(from, start);
    oscillator.frequency.exponentialRampToValueAtTime(to, start + seconds);
    oscillator.connect(this.createEnvelope(start, seconds, gain, attack));
    oscillator.start(start);
    oscillator.stop(start + seconds);
  }

  public noise({ filter, from, to = from, q = 0.7, seconds, gain, attack = 0.002, delay = 0 }: NoiseOptions): void {
    const start = this.context.currentTime + delay;
    const source = this.context.createBufferSource();
    source.buffer = this.noiseBuffer;
    source.loop = true;
    const shape = this.context.createBiquadFilter();
    shape.type = filter;
    shape.Q.value = q;
    shape.frequency.setValueAtTime(from, start);
    shape.frequency.exponentialRampToValueAtTime(to, start + seconds);
    source.connect(shape).connect(this.createEnvelope(start, seconds, gain, attack));
    source.start(start, Math.random());
    source.stop(start + seconds);
  }

  /** Metal que resuena: parciales inarmónicos, y los agudos se apagan antes. */
  public ring(base: number, seconds: number, gain: number, delay = 0): void {
    for (const [ratio, level] of [[1, 1], [2.32, 0.6], [3.87, 0.35], [5.43, 0.2]]) {
      this.tone({ from: base * ratio, seconds: seconds / Math.sqrt(ratio), gain: gain * level, delay });
    }
  }

  /** Cascotes: chasquidos sueltos, cada vez más espaciados y más graves. */
  public debris({ count, seconds, from, gain }: { count: number; seconds: number; from: number; gain: number }): void {
    for (let i = 0; i < count; i++) {
      const at = (i + Math.random()) / count;
      const size = Math.random();
      this.noise({
        filter: "bandpass",
        from: from * (1.5 - size) * (1.15 - at * 0.4),
        q: 3.5,
        seconds: 0.03 + size * 0.05,
        gain: gain * (0.5 + size * 0.8) * (1 - at * 0.6),
        delay: at ** 1.4 * seconds,
      });
    }
  }

  /** Garganta: un tono áspero que pasa por la resonancia de una boca que se abre y se cierra. */
  public voice({ from, to, mouth, seconds, gain, attack = 0.05, delay = 0, rough = 0 }: VoiceOptions): void {
    const start = this.context.currentTime + delay;
    const filter = this.context.createBiquadFilter();
    filter.type = "bandpass";
    filter.Q.value = 2.4;
    filter.frequency.setValueAtTime(mouth[0], start);
    filter.frequency.exponentialRampToValueAtTime(mouth[1], start + seconds);
    filter.connect(this.createEnvelope(start, seconds, gain, attack));
    for (const detune of [-14, 17]) {
      const oscillator = this.context.createOscillator();
      oscillator.type = "sawtooth";
      oscillator.detune.value = detune;
      oscillator.frequency.setValueAtTime(from, start);
      oscillator.frequency.exponentialRampToValueAtTime(to, start + seconds);
      oscillator.connect(filter);
      oscillator.start(start);
      oscillator.stop(start + seconds);
      if (rough <= 0) continue;
      // Un temblor rápido del tono convierte la nota en gruñido.
      const shake = this.context.createOscillator();
      shake.type = "square";
      shake.frequency.value = 23 + detune * 0.2;
      const depth = this.context.createGain();
      depth.gain.value = from * rough;
      shake.connect(depth).connect(oscillator.frequency);
      shake.start(start);
      shake.stop(start + seconds);
    }
  }

  private createEnvelope(start: number, seconds: number, gain: number, attack: number): GainNode {
    const envelope = this.context.createGain();
    envelope.gain.setValueAtTime(0, start);
    envelope.gain.linearRampToValueAtTime(gain, start + Math.min(attack, seconds * 0.9));
    envelope.gain.exponentialRampToValueAtTime(SILENCE, start + seconds);
    envelope.connect(this.output);
    return envelope;
  }
}
