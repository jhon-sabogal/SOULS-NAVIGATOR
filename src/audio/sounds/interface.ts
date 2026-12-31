import type { Sound } from "./Sound";

/** Menús y avisos: tonos limpios y cortos, que no se confunden con nada del combate. */
export const INTERFACE_SOUNDS = {
  menuMove: {
    play: (s) => {
      s.tone({ type: "triangle", from: 740, seconds: 0.07, gain: 0.05 });
      s.noise({ filter: "highpass", from: 5200, seconds: 0.025, gain: 0.03 });
    },
  },
  menuSelect: {
    play: (s) => {
      s.tone({ type: "triangle", from: 587, seconds: 0.3, gain: 0.1 });
      s.tone({ type: "triangle", from: 880, seconds: 0.55, gain: 0.08, delay: 0.035 });
      s.tone({ from: 1760, seconds: 0.5, gain: 0.02, delay: 0.035 });
    },
  },
  menuBack: {
    play: (s) => s.tone({ type: "triangle", from: 587, to: 392, seconds: 0.2, gain: 0.09 }),
  },
  refused: {
    play: (s) => {
      s.tone({ type: "triangle", from: 165, to: 123, seconds: 0.14, gain: 0.32 });
      s.noise({ filter: "lowpass", from: 700, to: 200, seconds: 0.07, gain: 0.22 });
    },
  },
  levelUp: {
    play: (s) => {
      for (const [i, note] of [392, 587, 784, 1175].entries()) {
        s.tone({ type: "triangle", from: note, seconds: 1.1 - i * 0.12, gain: 0.17 - i * 0.025, delay: i * 0.07 });
      }
      s.noise({ filter: "highpass", from: 3800, to: 7600, seconds: 0.9, gain: 0.06, attack: 0.4 });
    },
  },
  experience: {
    play: (s) => {
      s.tone({ from: 660, to: 990, seconds: 0.45, gain: 0.2 });
      s.tone({ from: 1320, to: 1980, seconds: 0.6, gain: 0.06, delay: 0.08 });
    },
  },
  ultimateReady: {
    play: (s) => {
      for (const [note, delay] of [[523, 0], [784, 0.07], [1047, 0.14]]) {
        s.tone({ type: "triangle", from: note, seconds: 0.8, gain: 0.15, delay });
      }
      s.noise({ filter: "bandpass", from: 2400, to: 6800, q: 2, seconds: 0.6, gain: 0.16, attack: 0.3 });
    },
  },
} satisfies Record<string, Sound>;
