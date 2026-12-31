import type { Synth } from "../Synth";
import type { Sound } from "./Sound";

/** Gorjeo: notas cortas y muy agudas que suben o bajan. */
function chirp(s: Synth, from: number, to: number, seconds: number, gain: number, delay: number): void {
  s.tone({ from, to, seconds, gain, attack: seconds * 0.3, delay });
  s.tone({ from: from * 2, to: to * 2, seconds: seconds * 0.8, gain: gain * 0.12, attack: seconds * 0.3, delay });
}

/** Lo que se oye de vez en cuando en la isla, aunque no haya nadie. */
export const NATURE_SOUNDS = {
  /** Una ola rompe en la orilla y se retira; `power` es cuánta roca tiene delante. */
  waveCrash: {
    channel: "ambience",
    reach: 95,
    play: (s, { pitch, power }) => {
      s.noise({ filter: "lowpass", from: (900 + 1700 * power) * pitch, to: 320, seconds: 3.1, gain: 0.55, attack: 0.55 - 0.35 * power });
      s.tone({ from: 62, to: 34, seconds: 0.9, gain: 0.5 * power, attack: 0.05, delay: 0.1 });
      s.noise({ filter: "highpass", from: 2600, to: 5200, seconds: 2.6, gain: 0.05 + 0.08 * power, attack: 0.7, delay: 0.5 });
    },
  },
  gull: {
    channel: "ambience",
    reach: 95,
    play: (s, { pitch }) => {
      const calls = 2 + Math.floor(Math.random() * 3);
      for (let i = 0; i < calls; i++) {
        const seconds = 0.34 - i * 0.03;
        s.voice({ from: 1120 * pitch, to: 690 * pitch, mouth: [2300, 1500], seconds, gain: 0.34 - i * 0.05, attack: 0.05, delay: i * 0.38 });
      }
    },
  },
  /** Un canto larguísimo mar adentro. */
  seaCreature: {
    channel: "ambience",
    reach: 260,
    play: (s, { pitch }) => {
      s.tone({ from: 165 * pitch, to: 294 * pitch, seconds: 2.6, gain: 0.3, attack: 0.9 });
      s.tone({ from: 330 * pitch, to: 588 * pitch, seconds: 2.4, gain: 0.07, attack: 0.9 });
      s.tone({ from: 294 * pitch, to: 196 * pitch, seconds: 3, gain: 0.26, attack: 0.5, delay: 2.2 });
    },
  },
  songbird: {
    channel: "ambience",
    reach: 60,
    play: (s, { pitch }) => {
      const base = (2500 + Math.random() * 1500) * pitch;
      const rises = Math.random() < 0.5;
      const notes = 3 + Math.floor(Math.random() * 5);
      for (let i = 0, at = 0; i < notes; i++) {
        const seconds = 0.06 + Math.random() * 0.09;
        const from = base * (1 + (i % 3) * 0.12);
        chirp(s, from, from * (rises ? 1.35 : 0.72), seconds, 0.17, at);
        at += seconds + 0.04 + Math.random() * 0.07;
      }
    },
  },
  /** Pájaro del bosque: tres notas largas de flauta, casi siempre las mismas. */
  forestBird: {
    channel: "ambience",
    reach: 80,
    play: (s, { pitch }) => {
      for (const [note, seconds, delay] of [[1175, 0.4, 0], [1568, 0.3, 0.46], [1319, 0.75, 0.82]]) {
        s.tone({ from: note * pitch, to: note * pitch * 0.985, seconds, gain: 0.2, attack: 0.06, delay });
        s.tone({ from: note * pitch * 2, seconds: seconds * 0.7, gain: 0.02, attack: 0.06, delay });
      }
    },
  },
  /** Loro: dos o tres gritos ásperos entre las palmeras. */
  parrot: {
    channel: "ambience",
    reach: 70,
    play: (s, { pitch }) => {
      const calls = 2 + Math.floor(Math.random() * 2);
      for (let i = 0; i < calls; i++) {
        s.voice({ from: 940 * pitch, to: 1320 * pitch, mouth: [2100, 3000], seconds: 0.16, gain: 0.2, attack: 0.02, delay: i * 0.31, rough: 0.09 });
        s.voice({ from: 1320 * pitch, to: 760 * pitch, mouth: [2900, 1700], seconds: 0.14, gain: 0.17, attack: 0.02, delay: i * 0.31 + 0.13, rough: 0.09 });
      }
    },
  },
  /** Una contraventana de la residencia se mueve con el viento y golpea la pared. */
  shutterCreak: {
    channel: "ambience",
    reach: 55,
    play: (s, { pitch }) => {
      s.voice({ from: 240 * pitch, to: 410 * pitch, mouth: [900, 1500], seconds: 1.1, gain: 0.13, attack: 0.4, rough: 0.22 });
      for (const [delay, gain] of [[1.25, 0.4], [1.62, 0.2]]) {
        s.tone({ from: 190 * pitch, to: 95, seconds: 0.12, gain, attack: 0.002, delay });
        s.noise({ filter: "bandpass", from: 900 * pitch, to: 500, q: 2, seconds: 0.09, gain: gain * 0.9, delay });
      }
    },
  },
  raven: {
    channel: "ambience",
    reach: 80,
    play: (s, { pitch }) => {
      const calls = 2 + Math.floor(Math.random() * 2);
      for (let i = 0; i < calls; i++) {
        s.voice({ from: 430 * pitch, to: 300, mouth: [1350, 950], seconds: 0.3, gain: 0.42, attack: 0.03, delay: i * 0.44, rough: 0.14 });
      }
    },
  },
  frog: {
    channel: "ambience",
    reach: 34,
    play: (s, { pitch }) => {
      for (let i = 0; i < 4; i++) {
        s.voice({ from: 178 * pitch, to: 214, mouth: [620, 980], seconds: 0.13, gain: 0.3, attack: 0.02, delay: i * 0.21, rough: 0.12 });
      }
    },
  },
  branchCreak: {
    channel: "ambience",
    reach: 40,
    play: (s, { pitch }) => {
      s.voice({ from: 96 * pitch, to: 128, mouth: [520, 860], seconds: 0.9, gain: 0.2, attack: 0.3, rough: 0.35 });
      s.debris({ count: 3, seconds: 0.7, from: 1500, gain: 0.1 });
    },
  },
  /** Águila sobre las cumbres; el eco hace el resto. */
  eagle: {
    channel: "ambience",
    reach: 170,
    play: (s, { pitch }) => {
      s.voice({ from: 1900 * pitch, to: 1250 * pitch, mouth: [3000, 2100], seconds: 0.95, gain: 0.32, attack: 0.05 });
      s.voice({ from: 1750 * pitch, to: 1200 * pitch, mouth: [2800, 2000], seconds: 0.6, gain: 0.2, attack: 0.05, delay: 1.15 });
    },
  },
  /** Algo muy grande llama al otro lado de la montaña. */
  farCreature: {
    channel: "ambience",
    reach: 260,
    play: (s, { pitch }) => {
      s.voice({ from: 82 * pitch, to: 123 * pitch, mouth: [240, 520], seconds: 2.2, gain: 0.8, attack: 0.8, rough: 0.02 });
      s.voice({ from: 123 * pitch, to: 73 * pitch, mouth: [520, 220], seconds: 2.4, gain: 0.7, attack: 0.3, delay: 2, rough: 0.02 });
    },
  },
  rockfall: {
    channel: "ambience",
    reach: 130,
    play: (s, { pitch }) => {
      s.debris({ count: 26, seconds: 3.2, from: 1100 * pitch, gain: 0.5 });
      s.noise({ filter: "lowpass", from: 300, to: 110, seconds: 2.6, gain: 0.6, attack: 0.5 });
      for (const delay of [0.2, 0.75, 1.5]) s.tone({ from: 95 * pitch, to: 42, seconds: 0.25, gain: 0.5, delay });
    },
  },
  /** Losas que llevan siglos cediendo. */
  stoneCreak: {
    channel: "ambience",
    reach: 50,
    play: (s, { pitch }) => {
      s.noise({ filter: "bandpass", from: 170 * pitch, to: 330, q: 7, seconds: 1.5, gain: 1, attack: 0.6 });
      s.noise({ filter: "bandpass", from: 900 * pitch, to: 640, q: 9, seconds: 0.9, gain: 0.4, attack: 0.4, delay: 0.4 });
      s.debris({ count: 5, seconds: 1.2, from: 2000, gain: 0.16 });
    },
  },
  /** Las piedras del círculo devuelven notas cuando les da el viento. */
  stoneChime: {
    channel: "ambience",
    reach: 60,
    play: (s, { pitch }) => {
      const note = [294, 330, 440, 494][Math.floor(Math.random() * 4)];
      s.tone({ from: note, seconds: 3.6, gain: 0.2, attack: 0.9 });
      s.tone({ from: note * 2.01, seconds: 2.8, gain: 0.07, attack: 0.7 });
      s.noise({ filter: "bandpass", from: note * 4 * pitch, q: 14, seconds: 2.6, gain: 0.2, attack: 1 });
    },
  },
} satisfies Record<string, Sound>;

export type NatureSound = keyof typeof NATURE_SOUNDS;
