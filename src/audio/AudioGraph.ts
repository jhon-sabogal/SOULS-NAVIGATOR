/** Canales que se regulan por separado en las opciones. */
export type AudioChannel = "music" | "effects" | "ambience";

export interface AudioGraph {
  context: BaseAudioContext;
  /** Volumen general. */
  master: GainNode;
  /** Entrada de cada canal; su ganancia es el volumen elegido en las opciones. */
  channels: Record<AudioChannel, GainNode>;
  /** Cola de la música, que lleva siempre la misma sala. */
  musicHall: GainNode;
  /** Por donde pasa toda la música; bajan un momento para que se oiga un aviso. */
  ducks: readonly GainNode[];
  /** Cuánto resuena el lugar en el que está el jugador. */
  placeHall: GainNode;
  /** Ecos sueltos que devuelven las montañas. */
  placeEcho: GainNode;
  /** Ruido blanco y ruido con el peso del viento y el mar. */
  noise: AudioBuffer;
  rumble: AudioBuffer;
}

const HALL_SECONDS = 3.2;
const ECHO_SECONDS = 0.42;

/**
 * Mesa de mezclas. Los efectos y el ambiente pasan enteros por la sala del lugar; la música elige
 * cuánto le manda cada instrumento.
 */
export function createAudioGraph(context: BaseAudioContext): AudioGraph {
  const gain = (value: number, ...targets: AudioNode[]): GainNode => {
    const node = context.createGain();
    node.gain.value = value;
    for (const target of targets) node.connect(target);
    return node;
  };

  // Evita la distorsión cuando coinciden varios sonidos fuertes.
  const limiter = context.createDynamicsCompressor();
  limiter.threshold.value = -14;
  limiter.ratio.value = 8;
  limiter.attack.value = 0.004;
  limiter.release.value = 0.22;
  limiter.connect(context.destination);
  const master = gain(1, limiter);

  const hall = context.createConvolver();
  hall.buffer = createHall(context);
  hall.connect(master);

  const delay = context.createDelay(1);
  delay.delayTime.value = ECHO_SECONDS;
  const distance = context.createBiquadFilter();
  distance.type = "lowpass";
  distance.frequency.value = 1500;
  const feedback = gain(0.42, delay);
  delay.connect(distance).connect(feedback);
  distance.connect(master);

  const ducks = [gain(1, master), gain(1, hall)];
  const placeHall = gain(0, hall);
  const placeEcho = gain(0, delay);
  return {
    context,
    master,
    channels: {
      music: gain(1, ducks[0]),
      effects: gain(1, master, placeHall, placeEcho),
      ambience: gain(1, master, placeHall, placeEcho),
    },
    musicHall: gain(1, ducks[1]),
    ducks,
    placeHall,
    placeEcho,
    noise: createNoise(context, false),
    rumble: createNoise(context, true),
  };
}

/** Respuesta de una sala de piedra: la cola pierde primero los agudos. */
function createHall(context: BaseAudioContext): AudioBuffer {
  const length = Math.floor(context.sampleRate * HALL_SECONDS);
  const buffer = context.createBuffer(2, length, context.sampleRate);
  for (let channel = 0; channel < 2; channel++) {
    const samples = buffer.getChannelData(channel);
    let smooth = 0;
    for (let i = 0; i < length; i++) {
      const t = i / length;
      smooth += (Math.random() * 2 - 1 - smooth) * (0.55 - 0.45 * t);
      samples[i] = smooth * (1 - t) ** 3 * Math.min(1, i / (context.sampleRate * 0.015));
    }
  }
  return buffer;
}

function createNoise(context: BaseAudioContext, isRumble: boolean): AudioBuffer {
  // Lo bastante largo para que no se note que se repite.
  const buffer = context.createBuffer(1, context.sampleRate * (isRumble ? 6 : 2), context.sampleRate);
  const samples = buffer.getChannelData(0);
  let level = 0;
  for (let i = 0; i < samples.length; i++) {
    const white = Math.random() * 2 - 1;
    level = (level + white * 0.035) * 0.992;
    samples[i] = isRumble ? level * 2.4 : white;
  }
  if (!isRumble) return buffer;
  // Funde el final con el principio, para que al repetirse no haga clic.
  const blend = Math.floor(context.sampleRate * 0.2);
  for (let i = 0; i < blend; i++) {
    const t = i / blend;
    const end = samples.length - blend + i;
    samples[end] = samples[end] * (1 - t) + samples[i] * t;
  }
  return buffer;
}
