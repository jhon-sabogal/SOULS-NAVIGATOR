import type { AudioGraph } from "./AudioGraph";

/** Lo que va directo y lo que se manda a la sala, por instrumento. */
const MIX = {
  strings: [1.15, 0.75],
  choir: [0.55, 1.7],
  flute: [0.9, 0.85],
  harp: [1.05, 0.5],
  horn: [1.15, 1.2],
  bell: [0.45, 1.1],
  low: [0.5, 0.06],
  drums: [0.85, 0.22],
} as const;

type Section = keyof typeof MIX;

/** Desafinación, en centésimas, de los que tocan a la vez: con tres no se oye un vaivén. */
const ENSEMBLE = [-9, 1, 8];

/** Resonancias de la boca: frecuencia y peso. */
const VOWELS = {
  a: [[730, 1], [1090, 0.5], [2440, 0.16]],
  o: [[450, 1], [800, 0.4], [2700, 0.07]],
  u: [[320, 1], [780, 0.16], [2240, 0.03]],
} as const;

const toFrequency = (note: number): number => 440 * 2 ** ((note - 69) / 12);

/**
 * Orquesta sintetizada. Las notas son MIDI (60 es el do central) y todo lo que se toca empieza en
 * `time`, el instante de la nota en curso.
 */
export class Instruments {
  public time = 0;
  private readonly sections: Record<Section, GainNode>;
  private readonly vibrato: OscillatorNode;
  private readonly vibratoDepth: GainNode;

  constructor(
    private readonly graph: AudioGraph,
    dry: AudioNode,
    wet: AudioNode,
  ) {
    const { context } = graph;
    const connect = ([direct, hall]: readonly [number, number]): GainNode => {
      const input = context.createGain();
      for (const [level, target] of [[direct, dry], [hall, wet]] as const) {
        const send = context.createGain();
        send.gain.value = level;
        input.connect(send).connect(target);
      }
      return input;
    };
    this.sections = Object.fromEntries(
      Object.entries(MIX).map(([name, levels]) => [name, connect(levels)]),
    ) as Record<Section, GainNode>;
    this.vibrato = context.createOscillator();
    this.vibrato.frequency.value = 5.1;
    this.vibratoDepth = context.createGain();
    this.vibratoDepth.gain.value = 6;
    this.vibrato.connect(this.vibratoDepth);
    this.vibrato.start();
  }

  public dispose(): void {
    this.vibrato.stop();
    for (const section of Object.values(this.sections)) section.disconnect();
  }

  /** Acorde de cuerdas que entra despacio. */
  public strings(notes: readonly number[], seconds: number, gain: number, cutoff = 1100, attack = 0.9): void {
    const release = Math.min(1.6, seconds * 0.6);
    const filter = this.filter("lowpass", cutoff, 0.4, this.sustain("strings", seconds, gain, attack, release));
    filter.frequency.setValueAtTime(cutoff * 0.45, this.time);
    filter.frequency.linearRampToValueAtTime(cutoff, this.time + attack * 1.4);
    for (const note of notes) {
      for (const cents of ENSEMBLE) this.oscillator("sawtooth", note, seconds + release * 1.6, filter, cents, true);
    }
  }

  /** Cuerda corta, con el arco rebotado: empuja el ritmo. */
  public spiccato(note: number, gain: number, cutoff = 1500, seconds = 0.2): void {
    const filter = this.filter("lowpass", cutoff, 0.7, this.pluck("strings", seconds, gain));
    filter.frequency.setValueAtTime(cutoff, this.time);
    filter.frequency.exponentialRampToValueAtTime(cutoff * 0.35, this.time + seconds);
    for (const cents of [-7, 7]) this.oscillator("sawtooth", note, seconds * 1.7, filter, cents);
  }

  /** Voces sin palabras. */
  public choir(notes: readonly number[], seconds: number, gain: number, vowel: keyof typeof VOWELS = "o", attack = 1.2): void {
    const release = Math.min(2, seconds * 0.6);
    const envelope = this.sustain("choir", seconds, gain, attack, release);
    const throat = this.graph.context.createGain();
    for (const [frequency, weight] of VOWELS[vowel]) {
      const mouth = this.graph.context.createGain();
      mouth.gain.value = weight * 2.2;
      mouth.connect(envelope);
      throat.connect(this.filter("bandpass", frequency, 6, mouth));
    }
    const chest = this.graph.context.createGain();
    chest.gain.value = 0.35;
    chest.connect(envelope);
    throat.connect(this.filter("lowpass", 420, 0.5, chest));
    for (const note of notes) {
      for (const cents of ENSEMBLE) this.oscillator("sawtooth", note, seconds + release * 1.6, throat, cents * 1.3, true);
    }
  }

  /** Flauta de madera, con algo de aire y un vibrato que llega tarde. */
  public flute(note: number, seconds: number, gain: number): void {
    const release = 0.35;
    const total = seconds + release * 1.6;
    const envelope = this.sustain("flute", seconds, gain, 0.09, release);
    const body = this.oscillator("sine", note, total, envelope);
    // El ataque entra un poco bajo, como al soplar.
    body.detune.setValueAtTime(-35, this.time);
    body.detune.linearRampToValueAtTime(0, this.time + 0.09);
    const { context } = this.graph;
    const swell = context.createGain();
    swell.gain.setValueAtTime(0, this.time + 0.3);
    swell.gain.linearRampToValueAtTime(2.2, this.time + 0.9);
    this.vibratoDepth.connect(swell).connect(body.detune);
    body.addEventListener("ended", () => this.vibratoDepth.disconnect(swell));
    this.oscillator("triangle", note, total, this.level(0.28, envelope), 3);
    this.oscillator("sine", note + 12, total, this.level(0.13, envelope));
    this.air("bandpass", toFrequency(note) * 2, 5, total, this.level(0.16, envelope));
  }

  /** Arpa o laúd. */
  public harp(note: number, gain: number, seconds = 1.9): void {
    const envelope = this.pluck("harp", seconds, gain);
    this.oscillator("triangle", note, seconds * 1.7, envelope);
    this.oscillator("sine", note + 12, seconds, this.decay(0.4, seconds * 0.45, envelope));
    this.oscillator("sine", note + 19.02, seconds * 0.6, this.decay(0.16, seconds * 0.2, envelope));
  }

  /** Trompas: se abren al entrar. */
  public horn(notes: readonly number[], seconds: number, gain: number, attack = 0.14): void {
    const release = 0.5;
    const filter = this.filter("lowpass", 900, 0.8, this.sustain("horn", seconds, gain, attack, release));
    filter.frequency.setValueAtTime(260, this.time);
    filter.frequency.linearRampToValueAtTime(1250, this.time + attack * 1.8);
    filter.frequency.setTargetAtTime(720, this.time + attack * 1.8, 0.4);
    for (const note of notes) {
      for (const cents of [-5, 5]) this.oscillator("sawtooth", note, seconds + release * 1.6, filter, cents);
      this.oscillator("triangle", note, seconds + release * 1.6, filter);
    }
  }

  public bell(note: number, gain: number, seconds = 4): void {
    const envelope = this.pluck("bell", seconds, gain);
    for (const [ratio, weight, life] of [[0.5, 0.4, 1], [1, 1, 0.9], [2.02, 0.5, 0.5], [2.41, 0.35, 0.4], [3.01, 0.22, 0.3], [4.52, 0.12, 0.16]]) {
      this.oscillator("sine", note + 12 * Math.log2(ratio), seconds * 1.6, this.decay(weight, seconds * life, envelope));
    }
  }

  /** Nota grave que sostiene la armonía. */
  public drone(note: number, seconds: number, gain: number): void {
    const envelope = this.sustain("low", seconds, gain, Math.min(1.8, seconds * 0.4), 2);
    this.oscillator("sine", note, seconds + 3.2, envelope);
    this.oscillator("triangle", note + 12, seconds + 3.2, this.level(0.22, envelope), 4);
  }

  /** Parche: un tono que cae en picado. */
  public drum(from: number, to: number, seconds: number, gain: number): void {
    const { context } = this.graph;
    const oscillator = context.createOscillator();
    oscillator.frequency.setValueAtTime(from, this.time);
    oscillator.frequency.exponentialRampToValueAtTime(to, this.time + seconds * 0.5);
    oscillator.connect(this.pluck("drums", seconds, gain));
    oscillator.start(this.time);
    oscillator.stop(this.time + seconds * 1.7);
  }

  /** Tambor grande de madera, con el golpe de la baqueta. */
  public taiko(gain: number): void {
    this.drum(118, 52, 0.5, gain);
    this.hiss("bandpass", 620, 0.09, gain * 0.9);
  }

  /** Cajas, sonajas y platillos. */
  public hiss(type: BiquadFilterType, frequency: number, seconds: number, gain: number, attack = 0.002): void {
    const envelope = attack > 0.05
      ? this.sustain("drums", attack, gain, attack, seconds - attack)
      : this.pluck("drums", seconds, gain);
    this.air(type, frequency, 0.8, seconds * 1.7, envelope);
  }

  private oscillator(type: OscillatorType, note: number, seconds: number, target: AudioNode, cents = 0, hasVibrato = false): OscillatorNode {
    const oscillator = this.graph.context.createOscillator();
    oscillator.type = type;
    oscillator.frequency.value = toFrequency(note);
    oscillator.detune.value = cents;
    if (hasVibrato) {
      this.vibratoDepth.connect(oscillator.detune);
      oscillator.addEventListener("ended", () => this.vibratoDepth.disconnect(oscillator.detune));
    }
    oscillator.connect(target);
    oscillator.start(this.time);
    oscillator.stop(this.time + seconds);
    return oscillator;
  }

  private air(type: BiquadFilterType, frequency: number, q: number, seconds: number, target: AudioNode): void {
    const source = this.graph.context.createBufferSource();
    source.buffer = this.graph.noise;
    source.loop = true;
    source.connect(this.filter(type, frequency, q, target));
    source.start(this.time, Math.random());
    source.stop(this.time + seconds);
  }

  private filter(type: BiquadFilterType, frequency: number, q: number, target: AudioNode): BiquadFilterNode {
    const filter = this.graph.context.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = frequency;
    filter.Q.value = q;
    filter.connect(target);
    return filter;
  }

  private level(value: number, target: AudioNode): GainNode {
    const node = this.graph.context.createGain();
    node.gain.value = value;
    node.connect(target);
    return node;
  }

  private decay(value: number, seconds: number, target: AudioNode): GainNode {
    const node = this.level(value, target);
    node.gain.setValueAtTime(value, this.time);
    node.gain.setTargetAtTime(0, this.time, seconds / 3);
    return node;
  }

  /** Sube, se mantiene y se apaga al terminar la nota. */
  private sustain(section: Section, seconds: number, gain: number, attack: number, release: number): GainNode {
    const node = this.level(0, this.sections[section]);
    const peak = this.time + Math.min(attack, seconds);
    node.gain.setValueAtTime(0, this.time);
    node.gain.linearRampToValueAtTime(gain, peak);
    node.gain.setTargetAtTime(0, Math.max(peak, this.time + seconds), release / 3);
    return node;
  }

  /** Suena de golpe y se va apagando. */
  private pluck(section: Section, seconds: number, gain: number): GainNode {
    const node = this.level(0, this.sections[section]);
    node.gain.setValueAtTime(0, this.time);
    node.gain.linearRampToValueAtTime(gain, this.time + 0.004);
    node.gain.setTargetAtTime(0, this.time + 0.004, seconds / 3.4);
    return node;
  }
}
