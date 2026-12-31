import type { Sound } from "./Sound";

/** El personaje: pasos según el suelo, esquiva, cambio de arma, pociones y daño recibido. */
export const PLAYER_SOUNDS = {
  stepGrass: {
    reach: 16,
    play: (s, { pitch, power }) => {
      s.noise({ filter: "bandpass", from: 2300 * pitch, to: 1300, q: 0.6, seconds: 0.11, gain: 0.085 + 0.12 * power, attack: 0.018 });
      s.tone({ from: 104 * pitch, to: 54, seconds: 0.08, gain: 0.085 + 0.17 * power });
    },
  },
  stepDirt: {
    reach: 16,
    play: (s, { pitch, power }) => {
      s.noise({ filter: "lowpass", from: 1500 * pitch, to: 320, seconds: 0.09, gain: 0.18 + 0.24 * power, attack: 0.006 });
      s.tone({ from: 112 * pitch, to: 56, seconds: 0.08, gain: 0.15 + 0.26 * power });
    },
  },
  stepSand: {
    reach: 14,
    play: (s, { pitch, power }) => {
      s.noise({ filter: "bandpass", from: 980 * pitch, to: 560, q: 0.7, seconds: 0.16, gain: 0.11 + 0.14 * power, attack: 0.035 });
    },
  },
  stepStone: {
    reach: 20,
    play: (s, { pitch, power }) => {
      s.noise({ filter: "bandpass", from: 2700 * pitch, to: 1700, q: 1.6, seconds: 0.045, gain: 0.24 + 0.3 * power });
      s.tone({ type: "triangle", from: 235 * pitch, to: 120, seconds: 0.06, gain: 0.14 + 0.2 * power });
    },
  },
  stepWater: {
    reach: 20,
    play: (s, { pitch, power }) => {
      s.noise({ filter: "bandpass", from: 1100 * pitch, to: 2700, q: 0.8, seconds: 0.22, gain: 0.12 + 0.16 * power, attack: 0.03 });
      for (const delay of [0.05, 0.11]) {
        s.tone({ from: 420 * pitch, to: 980, seconds: 0.05, gain: 0.03 + 0.03 * power, delay });
      }
    },
  },
  /** Caer desde lo alto. */
  land: {
    play: (s, { pitch, power }) => {
      s.tone({ from: 120 * pitch, to: 40, seconds: 0.2, gain: 0.28 + 0.7 * power });
      s.noise({ filter: "lowpass", from: 1200, to: 180, seconds: 0.16, gain: 0.21 + 0.42 * power });
    },
  },
  /** Tela que corta el aire y el cuerpo rodando por el suelo. */
  dodge: {
    play: (s, { pitch }) => {
      s.noise({ filter: "bandpass", from: 520 * pitch, to: 1500 * pitch, q: 0.8, seconds: 0.2, gain: 0.45, attack: 0.05 });
      s.noise({ filter: "lowpass", from: 620, to: 190, seconds: 0.26, gain: 0.42, attack: 0.05, delay: 0.13 });
      s.tone({ from: 92 * pitch, to: 48, seconds: 0.14, gain: 0.3, delay: 0.16 });
    },
  },
  /** Al ponerse en guardia para un parry: un roce de acero, discreto. */
  guard: {
    play: (s, { pitch }) => {
      s.noise({ filter: "bandpass", from: 2600 * pitch, to: 4600, q: 3.5, seconds: 0.13, gain: 0.39, attack: 0.03 });
      s.tone({ type: "triangle", from: 690 * pitch, to: 760, seconds: 0.09, gain: 0.075 });
    },
  },
  drawGreatsword: {
    play: (s, { pitch }) => {
      s.noise({ filter: "bandpass", from: 900, to: 2100 * pitch, q: 2, seconds: 0.26, gain: 0.32, attack: 0.08 });
      s.ring(290 * pitch, 0.7, 0.1, 0.12);
      s.tone({ from: 130, to: 80, seconds: 0.16, gain: 0.2, delay: 0.12 });
    },
  },
  drawRapier: {
    play: (s, { pitch }) => {
      // El roce al salir de la vaina y la hoja, que se queda cantando.
      s.noise({ filter: "bandpass", from: 2600, to: 7800 * pitch, q: 2.8, seconds: 0.24, gain: 0.28, attack: 0.09 });
      s.ring(1480 * pitch, 0.7, 0.07, 0.16);
      s.tone({ type: "triangle", from: 147, to: 110, seconds: 0.4, gain: 0.06, attack: 0.12, delay: 0.1 });
    },
  },
  drawWand: {
    play: (s, { pitch }) => {
      s.tone({ from: 440 * pitch, to: 880, seconds: 0.32, gain: 0.1, attack: 0.05 });
      s.tone({ from: 663 * pitch, to: 1326, seconds: 0.4, gain: 0.07, attack: 0.08 });
      s.noise({ filter: "bandpass", from: 1600, to: 4200, q: 3, seconds: 0.3, gain: 0.1, attack: 0.12 });
    },
  },
  /** Sin aliento: no queda stamina. */
  breathless: {
    play: (s, { pitch }) => {
      s.noise({ filter: "bandpass", from: 1250 * pitch, to: 720, q: 1.6, seconds: 0.3, gain: 0.3, attack: 0.09 });
      s.noise({ filter: "bandpass", from: 620 * pitch, to: 900, q: 1.8, seconds: 0.26, gain: 0.15, attack: 0.12, delay: 0.32 });
    },
  },
  potion: {
    play: (s) => {
      for (const [i, note] of [310, 360, 425].entries()) {
        s.tone({ from: note, to: note * 1.7, seconds: 0.09, gain: 0.2, delay: i * 0.12 });
      }
      s.tone({ from: 523, to: 659, seconds: 0.8, gain: 0.13, delay: 0.3 });
      s.tone({ from: 784, to: 988, seconds: 0.9, gain: 0.09, delay: 0.36 });
    },
  },
  hurt: {
    play: (s, { pitch, power }) => {
      s.noise({ filter: "lowpass", from: 1500, to: 140, seconds: 0.18, gain: 0.54 + 0.34 * power });
      s.tone({ type: "triangle", from: 125 * pitch, to: 40, seconds: 0.28, gain: 0.74 + 0.34 * power });
      s.voice({ from: 172 * pitch, to: 112, mouth: [820, 520], seconds: 0.24, gain: 0.32, attack: 0.015, rough: 0.05 });
    },
  },
  playerDeath: {
    play: (s) => {
      s.voice({ from: 168, to: 74, mouth: [760, 360], seconds: 0.9, gain: 0.26, attack: 0.03, rough: 0.05 });
      s.tone({ from: 150, to: 32, seconds: 1.6, gain: 0.6 });
      s.noise({ filter: "lowpass", from: 700, to: 90, seconds: 0.5, gain: 0.5, delay: 0.85 });
      s.tone({ from: 84, to: 34, seconds: 0.4, gain: 0.6, delay: 0.85 });
    },
  },
  /** La llama de energía crece y responde un acorde cálido. */
  rest: {
    play: (s) => {
      s.noise({ filter: "lowpass", from: 260, to: 2200, seconds: 1.1, gain: 0.5, attack: 0.35 });
      s.tone({ from: 74, to: 110, seconds: 0.9, gain: 0.35, attack: 0.3 });
      for (const [i, note] of [294, 440, 587, 740, 880].entries()) {
        s.tone({ type: i % 2 ? "sine" : "triangle", from: note, seconds: 2.4 - i * 0.2, gain: 0.12 - i * 0.014, attack: 0.06, delay: 0.3 + i * 0.09 });
      }
      s.noise({ filter: "highpass", from: 5200, to: 8600, seconds: 1.4, gain: 0.05, attack: 0.5, delay: 0.3 });
    },
  },
} satisfies Record<string, Sound>;
