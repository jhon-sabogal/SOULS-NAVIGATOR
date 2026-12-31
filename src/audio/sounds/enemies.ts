import type { Sound } from "./Sound";

/**
 * Enemigos comunes. Cada uno se reconoce de oído: el acechador gruñe, el guardián es una armadura
 * hueca, el espectro suena a vidrio y a susurro, y el coloso, a piedra que se arrastra.
 */
export const ENEMY_SOUNDS = {
  stalkerNotice: {
    reach: 40,
    play: (s, { pitch }) => {
      s.voice({ from: 235 * pitch, to: 140, mouth: [650, 1450], seconds: 0.55, gain: 0.5, attack: 0.04, rough: 0.28 });
      s.noise({ filter: "bandpass", from: 2100, to: 3300, q: 1.5, seconds: 0.45, gain: 0.2, attack: 0.08 });
    },
  },
  stalkerBreath: {
    reach: 18,
    play: (s, { pitch }) => {
      s.voice({ from: 74 * pitch, to: 60, mouth: [420, 300], seconds: 0.7, gain: 0.3, attack: 0.15, rough: 0.22 });
      s.noise({ filter: "bandpass", from: 950 * pitch, to: 600, q: 1.8, seconds: 0.28, gain: 0.12, attack: 0.1, delay: 0.1 });
    },
  },
  stalkerWindup: {
    play: (s, { pitch, seconds }) => {
      const length = Math.min(0.6, seconds);
      s.voice({ from: 125 * pitch, to: 300, mouth: [460, 1500], seconds: length, gain: 0.45, attack: length * 0.5, rough: 0.3 });
    },
  },
  stalkerSwing: {
    play: (s, { pitch }) => {
      for (const delay of [0, 0.035, 0.07]) {
        s.noise({ filter: "bandpass", from: 1500 * pitch, to: 4000, q: 1.8, seconds: 0.12, gain: 0.5, attack: 0.03, delay });
      }
    },
  },
  stalkerStep: {
    reach: 18,
    play: (s, { pitch }) => {
      s.noise({ filter: "lowpass", from: 1300 * pitch, to: 260, seconds: 0.06, gain: 0.42 });
      s.noise({ filter: "highpass", from: 3800, seconds: 0.02, gain: 0.13 });
    },
  },
  stalkerDeath: {
    reach: 40,
    play: (s, { pitch }) => {
      s.voice({ from: 390 * pitch, to: 95, mouth: [1350, 360], seconds: 0.95, gain: 0.5, attack: 0.02, rough: 0.16 });
      s.noise({ filter: "bandpass", from: 1500, to: 420, q: 1.4, seconds: 0.8, gain: 0.16, attack: 0.1 });
    },
  },

  guardianNotice: {
    reach: 40,
    play: (s, { pitch }) => {
      s.noise({ filter: "bandpass", from: 2300, to: 5600 * pitch, q: 3, seconds: 0.4, gain: 0.4, attack: 0.1 });
      s.ring(830 * pitch, 0.7, 0.12, 0.28);
      s.voice({ from: 112 * pitch, to: 96, mouth: [360, 520], seconds: 0.6, gain: 0.36, attack: 0.08, rough: 0.06 });
    },
  },
  guardianBreath: {
    reach: 18,
    play: (s, { pitch }) => {
      s.noise({ filter: "bandpass", from: 460 * pitch, to: 300, q: 4, seconds: 0.95, gain: 0.51, attack: 0.35 });
      s.ring(1460 * pitch, 0.12, 0.038, 0.4);
    },
  },
  guardianWindup: {
    play: (s, { pitch, seconds }) => {
      const length = Math.min(0.75, seconds);
      s.noise({ filter: "bandpass", from: 1700 * pitch, to: 4300, q: 5, seconds: length, gain: 0.42, attack: length * 0.6 });
      s.voice({ from: 104 * pitch, to: 142, mouth: [340, 560], seconds: length, gain: 0.32, attack: length * 0.4, rough: 0.05 });
    },
  },
  guardianSwing: {
    play: (s, { pitch }) => {
      s.noise({ filter: "bandpass", from: 520 * pitch, to: 2100, q: 1.2, seconds: 0.22, gain: 0.7, attack: 0.06 });
      s.tone({ from: 760 * pitch, to: 640, seconds: 0.22, gain: 0.03, attack: 0.05 });
    },
  },
  guardianStep: {
    reach: 24,
    play: (s, { pitch }) => {
      s.tone({ from: 112 * pitch, to: 50, seconds: 0.1, gain: 0.58 });
      s.noise({ filter: "bandpass", from: 2900 * pitch, to: 2100, q: 4, seconds: 0.05, gain: 0.41 });
      s.noise({ filter: "bandpass", from: 4300 * pitch, q: 7, seconds: 0.04, gain: 0.29, delay: 0.045 });
    },
  },
  guardianDeath: {
    reach: 40,
    play: (s, { pitch }) => {
      s.voice({ from: 138 * pitch, to: 58, mouth: [620, 240], seconds: 1.1, gain: 0.42, attack: 0.03, rough: 0.06 });
      for (const [base, delay] of [[720, 0.5], [980, 0.72], [560, 0.95]]) s.ring(base * pitch, 0.35, 0.1, delay);
    },
  },

  spectreNotice: {
    reach: 44,
    play: (s, { pitch }) => {
      s.tone({ from: 466 * pitch, to: 932, seconds: 1, gain: 0.13, attack: 0.25 });
      s.tone({ from: 494 * pitch, to: 988, seconds: 1, gain: 0.13, attack: 0.25 });
      s.noise({ filter: "bandpass", from: 1500, to: 3000, q: 5, seconds: 1, gain: 0.3, attack: 0.4 });
    },
  },
  spectreBreath: {
    reach: 20,
    play: (s, { pitch }) => {
      s.noise({ filter: "bandpass", from: 1500 * pitch, to: 2700, q: 7, seconds: 1.1, gain: 0.3, attack: 0.5 });
      s.noise({ filter: "bandpass", from: 2500 * pitch, to: 1300, q: 8, seconds: 0.9, gain: 0.2, attack: 0.3, delay: 0.7 });
      s.tone({ from: 311 * pitch, to: 293, seconds: 1.6, gain: 0.04, attack: 0.6 });
    },
  },
  spectreWindup: {
    play: (s, { seconds }) => {
      s.tone({ type: "triangle", from: 392, to: 1175, seconds, gain: 0.1, attack: seconds * 0.7 });
      s.tone({ type: "triangle", from: 415, to: 1245, seconds, gain: 0.1, attack: seconds * 0.7 });
      s.noise({ filter: "bandpass", from: 1200, to: 5200, q: 8, seconds, gain: 0.3, attack: seconds * 0.8 });
    },
  },
  spectreSwing: {
    play: (s, { pitch }) => {
      s.noise({ filter: "bandpass", from: 480 * pitch, to: 1900, q: 2.6, seconds: 0.4, gain: 0.55, attack: 0.1 });
      s.tone({ from: 830 * pitch, to: 311, seconds: 0.4, gain: 0.1, attack: 0.05 });
    },
  },
  spectreDeath: {
    reach: 44,
    play: (s, { pitch }) => {
      for (const note of [932, 988, 1397]) {
        s.tone({ from: note * pitch, to: note * 0.22, seconds: 1.5, gain: 0.11, attack: 0.03 });
      }
      s.noise({ filter: "bandpass", from: 4200, to: 500, q: 3, seconds: 1.4, gain: 0.3, attack: 0.05 });
    },
  },

  colossusNotice: {
    reach: 60,
    play: (s, { pitch }) => {
      s.voice({ from: 66 * pitch, to: 47, mouth: [250, 430], seconds: 1.3, gain: 0.75, attack: 0.18, rough: 0.2 });
      s.noise({ filter: "lowpass", from: 160, to: 420, seconds: 1.1, gain: 0.5, attack: 0.4 });
      s.debris({ count: 7, seconds: 1.1, from: 900, gain: 0.18 });
    },
  },
  colossusBreath: {
    reach: 26,
    play: (s, { pitch }) => {
      s.noise({ filter: "bandpass", from: 210 * pitch, to: 150, q: 2.6, seconds: 1.3, gain: 1, attack: 0.5 });
      s.debris({ count: 3, seconds: 0.9, from: 1100, gain: 0.14 });
    },
  },
  colossusWindup: {
    reach: 44,
    play: (s, { pitch, seconds }) => {
      s.voice({ from: 48 * pitch, to: 76, mouth: [190, 400], seconds, gain: 0.6, attack: seconds * 0.6, rough: 0.16 });
      s.noise({ filter: "bandpass", from: 260, to: 620, q: 2, seconds, gain: 0.45, attack: seconds * 0.7 });
      s.debris({ count: 5, seconds, from: 1300, gain: 0.12 });
    },
  },
  colossusSwing: {
    reach: 44,
    play: (s, { pitch }) => {
      s.noise({ filter: "bandpass", from: 130, to: 620 * pitch, q: 0.9, seconds: 0.45, gain: 1.2, attack: 0.14 });
    },
  },
  colossusStep: {
    reach: 44,
    play: (s, { pitch }) => {
      s.tone({ from: 78 * pitch, to: 32, seconds: 0.26, gain: 0.88 });
      s.noise({ filter: "lowpass", from: 520, to: 90, seconds: 0.2, gain: 0.64 });
      s.debris({ count: 3, seconds: 0.2, from: 1500, gain: 0.13 });
    },
  },
  colossusDeath: {
    reach: 60,
    play: (s, { pitch }) => {
      s.voice({ from: 72 * pitch, to: 34, mouth: [420, 160], seconds: 1.5, gain: 0.7, attack: 0.05, rough: 0.2 });
      s.debris({ count: 18, seconds: 1.7, from: 1200, gain: 0.3 });
    },
  },

  /** Un golpe llega al suelo. */
  groundImpact: {
    reach: 50,
    play: (s, { pitch, power }) => {
      s.tone({ from: 105 * pitch, to: 30, seconds: 0.25 + 0.25 * power, gain: 0.42 + 0.72 * power });
      s.noise({ filter: "lowpass", from: 1100 + 900 * power, to: 90, seconds: 0.25 + 0.25 * power, gain: 0.36 + 0.6 * power });
      s.debris({ count: 3 + Math.round(6 * power), seconds: 0.5, from: 1500, gain: 0.096 + 0.14 * power });
    },
  },
  /** Se aparta de un salto: aire y, al caer, los pies. */
  enemyHop: {
    reach: 26,
    play: (s, { pitch, power }) => {
      s.noise({ filter: "bandpass", from: 480 * pitch, to: 1500, q: 0.8, seconds: 0.2, gain: 0.34, attack: 0.05 });
      s.noise({ filter: "lowpass", from: 720, to: 220, seconds: 0.09, gain: 0.26 + 0.3 * power, delay: 0.27 });
    },
  },
  /** Un cuerpo cae al suelo; `power` es su peso. */
  bodyThud: {
    play: (s, { pitch, power }) => {
      s.tone({ from: 104 * pitch, to: 36, seconds: 0.2 + 0.25 * power, gain: 0.45 + 0.65 * power });
      s.noise({ filter: "lowpass", from: 800, to: 110, seconds: 0.22 + 0.2 * power, gain: 0.45 + 0.45 * power });
    },
  },
} satisfies Record<string, Sound>;
