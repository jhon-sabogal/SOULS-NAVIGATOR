import type { AudioGraph } from "../AudioGraph";

/** Fondo continuo que nunca deja de sonar: solo sube, baja y cambia de lado. */
interface Layer {
  set(level: number, pan?: number, brightness?: number): void;
  stop(): void;
}

/** Tiempo de respuesta de los fondos: bastan unos cientos de milisegundos para que no se note el cambio. */
const SMOOTH_SECONDS = 0.18;

interface NoiseOptions {
  source: "noise" | "rumble";
  filter: BiquadFilterType;
  frequency: number;
  q: number;
}

/** Ruido filtrado: mar, viento, hojas o agua. */
export function createNoiseLayer(graph: AudioGraph, { source, filter, frequency, q }: NoiseOptions): Layer {
  const { context, channels } = graph;
  const player = context.createBufferSource();
  player.buffer = graph[source];
  player.loop = true;
  const shape = context.createBiquadFilter();
  shape.type = filter;
  shape.frequency.value = frequency;
  shape.Q.value = q;
  const volume = context.createGain();
  volume.gain.value = 0;
  const panner = context.createStereoPanner();
  player.connect(shape).connect(volume).connect(panner).connect(channels.ambience);
  player.start(0, Math.random());
  return {
    set(level, pan = 0, brightness = 1) {
      const now = context.currentTime;
      volume.gain.setTargetAtTime(level, now, SMOOTH_SECONDS);
      panner.pan.setTargetAtTime(pan, now, SMOOTH_SECONDS);
      shape.frequency.setTargetAtTime(frequency * brightness, now, SMOOTH_SECONDS);
    },
    stop: () => player.stop(),
  };
}

/** Insectos: dos agudos que tiemblan muy deprisa y callan a ratos, cada uno a su aire. */
export function createInsectLayer({ context, channels }: AudioGraph): Layer {
  const volume = context.createGain();
  volume.gain.value = 0;
  volume.connect(channels.ambience);
  const oscillators: OscillatorNode[] = [];
  const oscillate = (type: OscillatorType, frequency: number, target: AudioNode | AudioParam): void => {
    const oscillator = context.createOscillator();
    oscillator.type = type;
    oscillator.frequency.value = frequency;
    if (target instanceof AudioParam) oscillator.connect(target);
    else oscillator.connect(target);
    oscillator.start();
    oscillators.push(oscillator);
  };
  for (const [pitch, buzz, rest, side] of [[4350, 27, 0.41, -0.6], [5120, 33, 0.27, 0.6]]) {
    const song = context.createGain();
    song.gain.value = 0.5;
    const phrase = context.createGain();
    phrase.gain.value = 0.35;
    const panner = context.createStereoPanner();
    panner.pan.value = side;
    song.connect(phrase).connect(panner).connect(volume);
    const depth = context.createGain();
    depth.gain.value = 0.5;
    depth.connect(song.gain);
    const swell = context.createGain();
    swell.gain.value = 0.35;
    swell.connect(phrase.gain);
    oscillate("sine", pitch, song);
    oscillate("square", buzz, depth);
    oscillate("sine", rest, swell);
  }
  return {
    set: (level) => volume.gain.setTargetAtTime(level, context.currentTime, SMOOTH_SECONDS * 4),
    stop: () => oscillators.forEach((oscillator) => oscillator.stop()),
  };
}

/** Zumbido cálido de la llama de energía de un punto de descanso. */
export function createFlameLayer(graph: AudioGraph): Layer {
  const { context, channels } = graph;
  const volume = context.createGain();
  volume.gain.value = 0;
  const panner = context.createStereoPanner();
  volume.connect(panner).connect(channels.ambience);
  const oscillators = [[220, 0.5], [330.8, 0.32], [441.5, 0.2], [660, 0.07]].map(([frequency, level]) => {
    const oscillator = context.createOscillator();
    oscillator.frequency.value = frequency;
    const gain = context.createGain();
    gain.gain.value = level;
    oscillator.connect(gain).connect(volume);
    oscillator.start();
    return oscillator;
  });
  const breath = createNoiseLayer(graph, { source: "rumble", filter: "bandpass", frequency: 520, q: 0.8 });
  return {
    set(level, pan = 0) {
      const now = context.currentTime;
      volume.gain.setTargetAtTime(level, now, SMOOTH_SECONDS);
      panner.pan.setTargetAtTime(pan, now, SMOOTH_SECONDS);
      breath.set(level * 2.2, pan);
    },
    stop() {
      for (const oscillator of oscillators) oscillator.stop();
      breath.stop();
    },
  };
}

export type { Layer };
