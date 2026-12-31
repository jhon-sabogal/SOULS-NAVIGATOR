import type { Synth } from "../Synth";
import type { Sound } from "./Sound";

/**
 * Firma del parry: un chasquido brillante y una quinta limpia que se queda cantando. Los choques de
 * armas normales son ásperos y sin nota, así que no hay forma de confundirlos.
 */
function playParryChime(s: Synth, octave: number, length: number): void {
  s.noise({ filter: "highpass", from: 7400, to: 4200, seconds: 0.055, gain: 0.75 });
  s.tone({ type: "square", from: 3520, to: 1760, seconds: 0.035, gain: 0.2 });
  const chord = [[1174.7, 1.5, 0.3], [1177.6, 1.4, 0.18], [1760, 1.3, 0.25], [2349.3, 1, 0.15], [3520, 0.7, 0.09]];
  for (const [i, [note, seconds, gain]] of chord.entries()) {
    s.tone({ from: note * octave, seconds: seconds * length, gain, delay: i * 0.006 });
  }
}

/** Armas del jugador e impactos. */
export const COMBAT_SOUNDS = {
  swingGreatsword: {
    play: (s, { pitch, power }) => {
      const heavy = power > 0.5;
      s.noise({ filter: "bandpass", from: (heavy ? 150 : 210) * pitch, to: (heavy ? 720 : 900) * pitch, q: 0.9, seconds: heavy ? 0.42 : 0.34, gain: heavy ? 1.1 : 0.95, attack: heavy ? 0.13 : 0.11 });
      s.tone({ from: 82 * pitch, to: 44, seconds: 0.32, gain: heavy ? 0.42 : 0.3, attack: 0.07 });
    },
  },
  swingRapier: {
    play: (s, { pitch }) => {
      s.noise({ filter: "bandpass", from: 1300 * pitch, to: 3900 * pitch, q: 1.5, seconds: 0.14, gain: 0.63, attack: 0.04 });
      s.noise({ filter: "highpass", from: 5200, to: 7600, seconds: 0.1, gain: 0.11, attack: 0.04 });
      // El aura vibra al cortar el aire.
      s.tone({ type: "triangle", from: 196 * pitch, to: 123, seconds: 0.2, gain: 0.12, attack: 0.03 });
    },
  },
  thrustRapier: {
    play: (s, { pitch }) => {
      s.noise({ filter: "bandpass", from: 2400 * pitch, to: 6200 * pitch, q: 2.2, seconds: 0.1, gain: 0.84, attack: 0.02 });
      s.tone({ from: 2300 * pitch, to: 3300, seconds: 0.09, gain: 0.07 });
    },
  },
  /** Corte de la rapier. */
  hitLight: {
    play: (s, { pitch }) => {
      s.noise({ filter: "bandpass", from: 3400 * pitch, to: 900, q: 0.8, seconds: 0.09, gain: 0.96 });
      s.tone({ from: 210 * pitch, to: 70, seconds: 0.13, gain: 0.8 });
    },
  },
  /** Pinchazo: más seco y más corto que un corte. */
  hitThrust: {
    play: (s, { pitch }) => {
      s.noise({ filter: "highpass", from: 3600 * pitch, to: 1500, seconds: 0.045, gain: 0.83 });
      s.tone({ from: 330 * pitch, to: 95, seconds: 0.09, gain: 0.83 });
      s.noise({ filter: "lowpass", from: 900, to: 260, seconds: 0.12, gain: 0.52, delay: 0.02 });
    },
  },
  /** Peso de la espada grande. */
  hitHeavy: {
    play: (s, { pitch, power }) => {
      s.noise({ filter: "lowpass", from: 2700, to: 150, seconds: 0.2 + 0.08 * power, gain: 0.91 });
      s.tone({ from: 132 * pitch, to: 31, seconds: 0.36 + 0.18 * power, gain: 1 + 0.35 * power });
      s.debris({ count: 3 + Math.round(5 * power), seconds: 0.4, from: 1300, gain: 0.12 });
      s.noise({ filter: "bandpass", from: 2100 * pitch, to: 900, q: 1.4, seconds: 0.06, gain: 0.59 });
    },
  },
  /** Chapa que se abolla: se suma al golpe contra quien lleva armadura. */
  armorHit: {
    play: (s, { pitch, power }) => {
      s.ring((620 - 330 * power) * pitch, 0.2 + 0.25 * power, 0.15 + 0.081 * power);
      s.noise({ filter: "bandpass", from: 3100 * pitch, to: 2100, q: 2, seconds: 0.05, gain: 0.37 });
    },
  },
  /** Piedra que se astilla. */
  stoneHit: {
    play: (s, { pitch, power }) => {
      s.debris({ count: 4 + Math.round(power * 4), seconds: 0.3, from: 1900 * pitch, gain: 0.52 });
      s.noise({ filter: "bandpass", from: 1300 * pitch, to: 520, q: 1.4, seconds: 0.09, gain: 1.2 });
    },
  },
  /** Golpear algo que apenas está ahí. */
  ghostHit: {
    play: (s, { pitch }) => {
      s.tone({ from: 880 * pitch, to: 415, seconds: 0.35, gain: 0.18 });
      s.noise({ filter: "bandpass", from: 2400, to: 900, q: 3, seconds: 0.3, gain: 0.26, attack: 0.02 });
    },
  },
  critical: {
    play: (s, { pitch }) => {
      s.noise({ filter: "lowpass", from: 4600, to: 180, seconds: 0.26, gain: 0.8 });
      s.tone({ from: 172 * pitch, to: 32, seconds: 0.42, gain: 0.95 });
      s.tone({ type: "triangle", from: 740, to: 494, seconds: 0.32, gain: 0.2 });
      s.tone({ type: "triangle", from: 1109, to: 740, seconds: 0.26, gain: 0.12 });
    },
  },
  parry: {
    ducksMusic: true,
    play: (s) => {
      playParryChime(s, 1, 1);
      s.tone({ from: 150, to: 42, seconds: 0.32, gain: 0.8 });
      s.noise({ filter: "lowpass", from: 1100, to: 130, seconds: 0.12, gain: 0.5 });
    },
  },
  /** La misma firma una octava más grave, sobre toneladas de acero frenadas en seco. */
  heavyParry: {
    ducksMusic: true,
    play: (s, { pitch }) => {
      playParryChime(s, 0.5, 1.7);
      s.ring(147 * pitch, 2.4, 0.26);
      s.tone({ from: 120, to: 26, seconds: 0.7, gain: 1 });
      s.noise({ filter: "lowpass", from: 1800, to: 90, seconds: 0.4, gain: 0.7 });
    },
  },
  /** Desvía el golpe pero no rompe la combinación: acero contra acero, seco y sin la quinta que canta. */
  deflect: {
    play: (s, { pitch, power }) => {
      const heavy = power > 0.5;
      s.noise({ filter: "highpass", from: 6200, to: 3000, seconds: 0.05, gain: 0.7 });
      s.ring((heavy ? 520 : 930) * pitch, heavy ? 0.5 : 0.28, heavy ? 0.3 : 0.24);
      s.tone({ type: "triangle", from: (heavy ? 260 : 410) * pitch, to: heavy ? 120 : 230, seconds: 0.12, gain: 0.45 });
      s.tone({ from: heavy ? 120 : 150, to: 46, seconds: heavy ? 0.34 : 0.18, gain: heavy ? 0.9 : 0.55 });
    },
  },
  /** El arma rebota: sordo y sin brillo. */
  protected: {
    play: (s, { pitch }) => {
      s.tone({ type: "triangle", from: 270 * pitch, to: 170, seconds: 0.14, gain: 0.52 });
      s.noise({ filter: "bandpass", from: 1500, to: 900, q: 2, seconds: 0.06, gain: 0.6 });
    },
  },
  /** Aviso de que lo que viene no admite parry: siempre el mismo, lo haga quien lo haga. */
  warning: {
    reach: 60,
    ducksMusic: true,
    play: (s) => {
      for (const [from, to] of [[196, 262], [208, 277]]) {
        s.tone({ type: "sawtooth", from, to, seconds: 0.6, gain: 0.17, attack: 0.02 });
      }
      s.tone({ from: 98, to: 131, seconds: 0.6, gain: 0.3, attack: 0.02 });
      s.noise({ filter: "bandpass", from: 700, to: 2600, q: 2, seconds: 0.55, gain: 0.2, attack: 0.4 });
    },
  },
  ultimateStart: {
    ducksMusic: true,
    play: (s) => {
      s.tone({ type: "sawtooth", from: 87, to: 349, seconds: 0.7, gain: 0.2, attack: 0.08 });
      s.tone({ type: "sawtooth", from: 131, to: 523, seconds: 0.7, gain: 0.14, attack: 0.08 });
      s.noise({ filter: "bandpass", from: 220, to: 3400, q: 1, seconds: 0.72, gain: 0.55, attack: 0.55 });
      s.tone({ from: 130, to: 44, seconds: 0.4, gain: 0.55 });
    },
  },
  ultimateSlam: {
    play: (s) => {
      s.noise({ filter: "lowpass", from: 3800, to: 60, seconds: 1.1, gain: 1 });
      s.tone({ from: 98, to: 25, seconds: 1, gain: 1 });
      s.debris({ count: 12, seconds: 1.1, from: 1500, gain: 0.22 });
      for (const note of [294, 440, 587]) s.tone({ type: "triangle", from: note, seconds: 1.5, gain: 0.09, delay: 0.03 });
    },
  },
} satisfies Record<string, Sound>;
