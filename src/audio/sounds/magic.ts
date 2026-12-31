import type { Sound } from "./Sound";

/** Hechizos: vidrio para el proyectil, aire que arde para el fuego y un latigazo para el rayo. */
export const MAGIC_SOUNDS = {
  arcane: {
    play: (s, { pitch }) => {
      s.tone({ from: 990 * pitch, to: 392, seconds: 0.24, gain: 0.24 });
      s.tone({ from: 1485 * pitch, to: 620, seconds: 0.18, gain: 0.1 });
      s.noise({ filter: "bandpass", from: 2800, to: 900, q: 2, seconds: 0.2, gain: 0.35, attack: 0.02 });
    },
  },
  arcaneHit: {
    play: (s, { pitch }) => {
      s.tone({ type: "triangle", from: 560 * pitch, to: 130, seconds: 0.2, gain: 0.4 });
      s.ring(1245 * pitch, 0.35, 0.08);
      s.noise({ filter: "lowpass", from: 3600, to: 400, seconds: 0.12, gain: 0.4 });
    },
  },
  fireCast: {
    play: (s, { pitch }) => {
      s.noise({ filter: "bandpass", from: 260, to: 1500 * pitch, q: 0.7, seconds: 0.5, gain: 0.85, attack: 0.09 });
      s.tone({ from: 70, to: 128, seconds: 0.4, gain: 0.4, attack: 0.08 });
    },
  },
  explosion: {
    reach: 60,
    play: (s, { pitch }) => {
      s.noise({ filter: "lowpass", from: 2600, to: 80, seconds: 0.85, gain: 1 });
      s.tone({ from: 118 * pitch, to: 28, seconds: 0.65, gain: 0.95 });
      s.noise({ filter: "highpass", from: 2400, to: 4200, seconds: 0.5, gain: 0.1, attack: 0.1, delay: 0.12 });
    },
  },
  burn: {
    play: (s, { pitch }) => {
      s.noise({ filter: "highpass", from: 1800 * pitch, to: 3400, seconds: 0.18, gain: 0.15, attack: 0.03 });
      s.debris({ count: 3, seconds: 0.16, from: 3600, gain: 0.07 });
    },
  },
  lightning: {
    reach: 60,
    play: (s, { pitch }) => {
      s.noise({ filter: "highpass", from: 7000, to: 900, seconds: 0.3, gain: 0.75 });
      s.tone({ type: "sawtooth", from: 1700 * pitch, to: 62, seconds: 0.22, gain: 0.3 });
      s.debris({ count: 7, seconds: 0.35, from: 5200, gain: 0.2 });
      s.tone({ from: 105, to: 34, seconds: 0.4, gain: 0.6, delay: 0.02 });
    },
  },
  heal: {
    play: (s) => {
      for (const [i, note] of [392, 494, 587, 784].entries()) {
        s.tone({ from: note, to: note * 1.06, seconds: 1 - i * 0.05, gain: 0.15 - i * 0.02, attack: 0.05, delay: i * 0.09 });
      }
      s.noise({ filter: "bandpass", from: 1600, to: 4800, q: 2, seconds: 0.8, gain: 0.08, attack: 0.35 });
    },
  },
  /** Orbe de un espectro: el mismo vidrio, pero agrietado. */
  orbCast: {
    reach: 45,
    play: (s, { pitch }) => {
      s.tone({ from: 392 * pitch, to: 785, seconds: 0.3, gain: 0.2 });
      s.tone({ from: 415 * pitch, to: 831, seconds: 0.3, gain: 0.2 });
      s.noise({ filter: "bandpass", from: 900, to: 2600, q: 2.5, seconds: 0.32, gain: 0.4, attack: 0.05 });
    },
  },
} satisfies Record<string, Sound>;
