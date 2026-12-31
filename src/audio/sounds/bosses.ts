import type { Sound } from "./Sound";

/**
 * Los dos caballeros. El veloz es acero fino: chasquidos cortos y secos. El colosal es una mole:
 * crujidos hondos que se sienten antes de verlo. Sus preparaciones se distinguen sin mirar.
 */
export const BOSS_SOUNDS = {
  swiftAwaken: {
    reach: 120,
    play: (s) => {
      s.noise({ filter: "bandpass", from: 1500, to: 6400, q: 3, seconds: 0.8, gain: 0.55, attack: 0.3, delay: 0.5 });
      s.ring(980, 1.8, 0.16, 1.1);
      s.tone({ type: "sawtooth", from: 73, to: 110, seconds: 1.8, gain: 0.2, attack: 0.8 });
      s.voice({ from: 98, to: 82, mouth: [300, 640], seconds: 1.4, gain: 0.4, attack: 0.4, rough: 0.05 });
    },
  },
  colossalAwaken: {
    reach: 120,
    play: (s) => {
      s.voice({ from: 41, to: 58, mouth: [150, 380], seconds: 2.4, gain: 0.8, attack: 1, rough: 0.1 });
      s.noise({ filter: "bandpass", from: 190, to: 520, q: 2, seconds: 2.2, gain: 0.7, attack: 1.2 });
      s.debris({ count: 14, seconds: 2.2, from: 1000, gain: 0.2 });
      s.ring(131, 2.6, 0.2, 1.4);
    },
  },
  swiftBreath: {
    reach: 22,
    play: (s, { pitch }) => {
      s.noise({ filter: "bandpass", from: 640 * pitch, to: 430, q: 4, seconds: 0.6, gain: 0.48, attack: 0.2 });
    },
  },
  colossalBreath: {
    reach: 34,
    play: (s, { pitch }) => {
      s.noise({ filter: "bandpass", from: 240 * pitch, to: 150, q: 3.4, seconds: 1.6, gain: 0.85, attack: 0.6 });
      s.ring(210 * pitch, 0.5, 0.05, 0.5);
    },
  },
  swiftStep: {
    reach: 26,
    play: (s, { pitch }) => {
      s.noise({ filter: "bandpass", from: 3000 * pitch, to: 1900, q: 3, seconds: 0.05, gain: 0.43 });
      s.tone({ from: 150 * pitch, to: 80, seconds: 0.05, gain: 0.29 });
    },
  },
  colossalStep: {
    reach: 70,
    play: (s, { pitch }) => {
      s.tone({ from: 74 * pitch, to: 27, seconds: 0.38, gain: 1 });
      s.noise({ filter: "lowpass", from: 460, to: 70, seconds: 0.3, gain: 0.68 });
      s.noise({ filter: "bandpass", from: 1500 * pitch, to: 900, q: 4, seconds: 0.12, gain: 0.22, delay: 0.02 });
    },
  },

  /** Estocada en camino: dos chasquidos metálicos, cortos y secos. */
  thrustReady: {
    reach: 50,
    play: (s, { pitch }) => {
      for (const delay of [0, 0.075]) {
        s.noise({ filter: "bandpass", from: 4600 * pitch, q: 5, seconds: 0.028, gain: 1, delay });
        s.ring(2150 * pitch, 0.1, 0.16, delay);
      }
    },
  },
  /** Corte en camino: la hoja se desliza. */
  cutReady: {
    reach: 50,
    play: (s, { pitch, seconds }) => {
      const length = Math.min(0.45, seconds);
      s.noise({ filter: "bandpass", from: 1500 * pitch, to: 3900, q: 4, seconds: length, gain: 0.5, attack: length * 0.6 });
    },
  },
  /** El mandoble se levanta: metal que gime y un grave que crece hasta que cae. */
  greatLift: {
    reach: 80,
    play: (s, { pitch, seconds }) => {
      s.voice({ from: 44 * pitch, to: 69, mouth: [170, 420], seconds, gain: 0.7, attack: seconds * 0.7, rough: 0.05 });
      s.noise({ filter: "bandpass", from: 300, to: 780, q: 5, seconds, gain: 0.5, attack: seconds * 0.6 });
      s.tone({ from: 38, to: 55, seconds, gain: 0.4, attack: seconds * 0.7 });
    },
  },
  /** Golpe retrasado: sube deprisa, cruje en lo alto y calla justo antes de caer. */
  greatHold: {
    reach: 80,
    play: (s, { pitch, seconds }) => {
      s.voice({ from: 44 * pitch, to: 74, mouth: [170, 460], seconds: seconds * 0.4, gain: 0.7, attack: seconds * 0.25, rough: 0.05 });
      s.tone({ from: 38, to: 60, seconds: seconds * 0.4, gain: 0.4, attack: seconds * 0.25 });
      for (const at of [0.45, 0.58, 0.68, 0.76]) {
        s.noise({ filter: "bandpass", from: 520 * pitch, to: 340, q: 9, seconds: 0.09, gain: 1.1, attack: 0.01, delay: seconds * at });
      }
    },
  },
  /** Golpe rápido: un tirón seco, sin aviso largo. */
  greatSnatch: {
    reach: 80,
    play: (s, { pitch, seconds }) => {
      s.noise({ filter: "bandpass", from: 900 * pitch, to: 420, q: 2.4, seconds: 0.16, gain: 1, attack: 0.01 });
      s.tone({ from: 92 * pitch, to: 46, seconds: 0.22, gain: 0.7 });
      s.noise({ filter: "bandpass", from: 420, to: 900, q: 3, seconds, gain: 0.35, attack: seconds * 0.7 });
    },
  },
  /** Dos jadeos huecos: la combinación ha terminado. */
  colossalPant: {
    reach: 44,
    play: (s, { pitch }) => {
      for (const delay of [0.25, 0.85]) {
        s.noise({ filter: "bandpass", from: 330 * pitch, to: 170, q: 3, seconds: 0.42, gain: 2, attack: 0.1, delay });
      }
    },
  },
  quake: {
    reach: 110,
    play: (s) => {
      s.tone({ from: 88, to: 22, seconds: 1.1, gain: 1.1 });
      s.noise({ filter: "lowpass", from: 900, to: 60, seconds: 0.9, gain: 1 });
      s.debris({ count: 16, seconds: 1.2, from: 900, gain: 0.24 });
    },
  },
  /** El mandoble arrastra por el suelo antes de barrer. */
  greatDrag: {
    reach: 80,
    play: (s, { pitch, seconds }) => {
      s.noise({ filter: "bandpass", from: 620 * pitch, to: 1250, q: 3, seconds, gain: 0.55, attack: seconds * 0.4 });
      s.tone({ from: 58, to: 42, seconds, gain: 0.4, attack: seconds * 0.5 });
      s.debris({ count: 6, seconds, from: 2200, gain: 0.1 });
    },
  },
  swiftCut: {
    reach: 50,
    play: (s, { pitch }) => {
      s.noise({ filter: "bandpass", from: 900 * pitch, to: 3400 * pitch, q: 1.5, seconds: 0.16, gain: 0.86, attack: 0.05 });
    },
  },
  swiftThrust: {
    reach: 50,
    play: (s, { pitch }) => {
      s.noise({ filter: "highpass", from: 2200 * pitch, to: 6400, seconds: 0.12, gain: 0.6, attack: 0.015 });
      s.tone({ from: 1500 * pitch, to: 780, seconds: 0.08, gain: 0.1 });
    },
  },
  /** Patada en camino: apoya la bota y las placas de la pierna se cierran. Sin filo que suene. */
  kickReady: {
    reach: 50,
    play: (s, { pitch }) => {
      s.tone({ from: 170 * pitch, to: 85, seconds: 0.12, gain: 1 });
      s.noise({ filter: "bandpass", from: 1100 * pitch, to: 700, q: 1.8, seconds: 0.14, gain: 1.2, delay: 0.03 });
    },
  },
  swiftKick: {
    reach: 50,
    play: (s, { pitch }) => {
      s.noise({ filter: "bandpass", from: 380 * pitch, to: 1300 * pitch, q: 1.2, seconds: 0.18, gain: 0.95, attack: 0.05 });
      s.tone({ from: 130 * pitch, to: 60, seconds: 0.12, gain: 0.35, attack: 0.03 });
    },
  },
  /** Cuchillas entre los dedos: tres tintineos que suben. */
  knifeReady: {
    reach: 60,
    play: (s, { pitch }) => {
      for (const [i, delay] of [0, 0.06, 0.12].entries()) {
        s.ring((1900 + i * 430) * pitch, 0.13, 0.18, delay);
        s.noise({ filter: "bandpass", from: 5200 * pitch, q: 6, seconds: 0.024, gain: 0.7, delay });
      }
    },
  },
  swiftThrow: {
    reach: 60,
    play: (s, { pitch }) => {
      s.noise({ filter: "bandpass", from: 5600 * pitch, to: 2100, q: 2.4, seconds: 0.2, gain: 0.95, attack: 0.012 });
      s.tone({ from: 2300 * pitch, to: 1250, seconds: 0.12, gain: 0.07 });
    },
  },
  /** Cuchillas de sombra que se alzan a su alrededor. */
  bladesRise: {
    reach: 80,
    play: (s, { pitch }) => {
      s.noise({ filter: "bandpass", from: 500, to: 3600, q: 3, seconds: 0.7, gain: 0.55, attack: 0.5 });
      for (const [i, note] of [880, 1047, 1319, 1568, 1760].entries()) s.ring(note * pitch, 0.5, 0.09, 0.25 + i * 0.07);
    },
  },
  /** Una de ellas sale: aviso agudo y silbido. */
  bladeRelease: {
    reach: 70,
    play: (s, { pitch }) => {
      s.ring(2350 * pitch, 0.22, 0.24);
      s.noise({ filter: "bandpass", from: 6200 * pitch, to: 1900, q: 2, seconds: 0.24, gain: 0.85, attack: 0.02 });
    },
  },
  /** Se hace sombra: el aire se hunde hacia dentro. Al volver, sale de golpe. */
  shadowOut: {
    reach: 70,
    play: (s) => {
      s.noise({ filter: "bandpass", from: 2600, to: 240, q: 2, seconds: 0.5, gain: 0.8, attack: 0.04 });
      s.tone({ type: "sawtooth", from: 220, to: 55, seconds: 0.5, gain: 0.16, attack: 0.03 });
    },
  },
  shadowIn: {
    reach: 70,
    play: (s) => {
      s.noise({ filter: "bandpass", from: 300, to: 3200, q: 2, seconds: 0.2, gain: 0.85, attack: 0.1 });
      s.ring(740, 0.5, 0.2, 0.12);
    },
  },
  colossalSwing: {
    reach: 80,
    play: (s, { pitch }) => {
      s.noise({ filter: "bandpass", from: 100, to: 520 * pitch, q: 0.9, seconds: 0.62, gain: 1, attack: 0.2 });
      s.tone({ from: 70 * pitch, to: 42, seconds: 0.5, gain: 0.45, attack: 0.1 });
    },
  },
  /** Toda su masa deja el suelo. */
  colossalLeap: {
    reach: 90,
    play: (s, { pitch }) => {
      s.tone({ from: 62 * pitch, to: 104, seconds: 0.5, gain: 0.8, attack: 0.05 });
      s.noise({ filter: "lowpass", from: 900, to: 180, seconds: 0.6, gain: 0.8, attack: 0.03 });
      s.noise({ filter: "bandpass", from: 160, to: 620, q: 1, seconds: 0.8, gain: 0.7, attack: 0.35 });
      s.debris({ count: 9, seconds: 0.7, from: 1300, gain: 0.18 });
    },
  },
  /** El suelo se abre y el crujido se aleja. */
  rift: {
    reach: 110,
    play: (s, { pitch }) => {
      s.tone({ from: 96 * pitch, to: 26, seconds: 0.8, gain: 1 });
      s.noise({ filter: "lowpass", from: 1500, to: 90, seconds: 0.4, gain: 0.8 });
      s.noise({ filter: "bandpass", from: 260, to: 1100, q: 1.6, seconds: 1, gain: 0.9, attack: 0.25 });
      s.debris({ count: 20, seconds: 1.1, from: 1500, gain: 0.22 });
    },
  },
  bossDash: {
    reach: 50,
    play: (s, { pitch }) => {
      s.noise({ filter: "bandpass", from: 420 * pitch, to: 1700, q: 0.8, seconds: 0.26, gain: 0.55, attack: 0.05 });
      for (const delay of [0.05, 0.11, 0.17]) {
        s.noise({ filter: "lowpass", from: 760, to: 300, seconds: 0.06, gain: 0.26, attack: 0.02, delay });
      }
    },
  },
  groundHit: {
    reach: 90,
    play: (s, { pitch }) => {
      s.tone({ from: 92 * pitch, to: 25, seconds: 0.6, gain: 1 });
      s.noise({ filter: "lowpass", from: 1700, to: 80, seconds: 0.55, gain: 0.85 });
      s.ring(196 * pitch, 0.9, 0.11);
      s.debris({ count: 8, seconds: 0.8, from: 1500, gain: 0.16 });
    },
  },
  /** Silbido que sube sin parar: nada más suena así. */
  pierceCharge: {
    reach: 90,
    ducksMusic: true,
    play: (s, { seconds }) => {
      s.tone({ type: "sawtooth", from: 330, to: 1320, seconds, gain: 0.14, attack: seconds * 0.5 });
      s.tone({ type: "sawtooth", from: 349, to: 1397, seconds, gain: 0.14, attack: seconds * 0.5 });
      s.noise({ filter: "bandpass", from: 1200, to: 6500, q: 4, seconds, gain: 0.4, attack: seconds * 0.8 });
    },
  },
  pierceRelease: {
    reach: 90,
    play: (s) => {
      s.noise({ filter: "highpass", from: 5200, to: 500, seconds: 0.45, gain: 0.85 });
      s.tone({ type: "sawtooth", from: 1500, to: 90, seconds: 0.4, gain: 0.32 });
      s.tone({ from: 120, to: 34, seconds: 0.4, gain: 0.7 });
    },
  },
  /** Trueno grave que crece y late cada vez más fuerte. */
  cataclysmCharge: {
    reach: 120,
    ducksMusic: true,
    play: (s, { seconds }) => {
      s.tone({ type: "sawtooth", from: 41, to: 82, seconds, gain: 0.4, attack: seconds * 0.6 });
      s.tone({ type: "sawtooth", from: 43.5, to: 87, seconds, gain: 0.4, attack: seconds * 0.6 });
      s.noise({ filter: "lowpass", from: 90, to: 900, seconds, gain: 0.85, attack: seconds * 0.85 });
      // Latidos cada vez más seguidos.
      for (let beat = 0, at = 0; at < seconds - 0.1; beat++, at += Math.max(0.16, 0.55 - beat * 0.06)) {
        s.tone({ from: 92, to: 38, seconds: 0.2, gain: 0.35 + 0.4 * (at / seconds), delay: at });
      }
    },
  },
  cataclysm: {
    reach: 120,
    play: (s) => {
      s.tone({ from: 88, to: 20, seconds: 1.6, gain: 1 });
      s.noise({ filter: "lowpass", from: 3600, to: 50, seconds: 1.6, gain: 1 });
      s.ring(147, 2.2, 0.18);
      s.debris({ count: 20, seconds: 1.8, from: 1300, gain: 0.26 });
    },
  },
  /** La energía desborda la armadura. */
  corruption: {
    reach: 120,
    play: (s) => {
      s.tone({ type: "sawtooth", from: 55, to: 39, seconds: 2.2, gain: 0.35, attack: 0.4 });
      s.tone({ from: 104, to: 311, seconds: 2, gain: 0.14, attack: 1 });
      s.tone({ from: 110, to: 330, seconds: 2, gain: 0.14, attack: 1 });
      s.noise({ filter: "bandpass", from: 240, to: 2400, q: 2, seconds: 1.9, gain: 0.55, attack: 1.7 });
    },
  },
  burst: {
    reach: 120,
    play: (s) => {
      s.tone({ from: 124, to: 23, seconds: 1.3, gain: 1 });
      s.noise({ filter: "lowpass", from: 5200, to: 90, seconds: 1.2, gain: 1 });
      s.tone({ type: "sawtooth", from: 660, to: 95, seconds: 0.7, gain: 0.18 });
    },
  },
  swiftDeath: {
    reach: 120,
    play: (s) => {
      s.voice({ from: 208, to: 62, mouth: [900, 260], seconds: 2, gain: 0.5, attack: 0.04, rough: 0.05 });
      s.tone({ type: "triangle", from: 587, to: 147, seconds: 2.4, gain: 0.14 });
      s.noise({ filter: "bandpass", from: 3200, to: 260, q: 1.4, seconds: 2.2, gain: 0.4, attack: 0.1 });
    },
  },
  colossalDeath: {
    reach: 120,
    play: (s) => {
      s.voice({ from: 92, to: 30, mouth: [520, 130], seconds: 3, gain: 0.85, attack: 0.08, rough: 0.12 });
      s.tone({ type: "triangle", from: 196, to: 37, seconds: 3, gain: 0.25 });
      s.noise({ filter: "bandpass", from: 1100, to: 120, q: 1.2, seconds: 2.8, gain: 0.55, attack: 0.2 });
    },
  },
  swordDrop: {
    reach: 80,
    play: (s, { pitch, power }) => {
      const base = power > 0.5 ? 250 : 690;
      for (const [delay, level] of [[0, 1], [0.24, 0.5], [0.4, 0.28]]) {
        s.ring(base * pitch * (1 + delay * 0.12), 1.1, 0.24 * level, delay);
        s.noise({ filter: "highpass", from: 3800, to: 2200, seconds: 0.08, gain: 0.35 * level, delay });
      }
      if (power > 0.5) s.tone({ from: 95, to: 32, seconds: 0.4, gain: 0.7 });
    },
  },
  bossCollapse: {
    reach: 120,
    play: (s, { pitch, power }) => {
      s.tone({ from: 88 * pitch, to: 24, seconds: 0.4 + 0.6 * power, gain: 0.7 + 0.3 * power });
      s.noise({ filter: "lowpass", from: 1100, to: 60, seconds: 0.5 + 0.6 * power, gain: 0.55 + 0.35 * power });
      for (const [base, delay] of [[640, 0.06], [860, 0.19], [510, 0.33]]) {
        s.ring(base * (1 - 0.6 * power) * pitch, 0.5 + 0.5 * power, 0.1, delay);
      }
    },
  },
  /** El cuerpo se deshace en motas de luz. */
  dissolve: {
    reach: 80,
    play: (s) => {
      s.noise({ filter: "bandpass", from: 1400, to: 7200, q: 2, seconds: 1.6, gain: 0.22, attack: 0.6 });
      for (const [i, note] of [587, 880, 1175, 1760].entries()) {
        s.tone({ from: note, to: note * 1.5, seconds: 1.2, gain: 0.05, attack: 0.3, delay: i * 0.14 });
      }
    },
  },
} satisfies Record<string, Sound>;
