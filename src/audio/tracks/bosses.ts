import type { BossId } from "@/enemies/bosses/BossTypes";
import { type Chord, type MelodyNote, playMelody, type Track } from "./Track";

type Melody = Readonly<Record<number, readonly MelodyNote[]>>;

// --- Caballero veloz: re menor a 152 pulsaciones. Cuerdas nerviosas, caja marcial y, en la segunda
// --- fase, el doble de notas, voces y una melodía urgente -------------------------------------------

const SWIFT_CHORDS: readonly Chord[] = [
  [38, 62, 65, 69], [38, 62, 65, 69], [34, 58, 62, 65], [33, 57, 61, 64],
  [38, 62, 65, 69], [41, 60, 65, 69], [43, 58, 62, 67], [45, 57, 61, 64],
];
const SWIFT_MELODY: Melody = {
  0: [[0, 81, 6], [6, 80, 2], [8, 81, 4], [12, 77, 4]],
  1: [[0, 74, 6], [6, 76, 2], [8, 77, 4], [12, 81, 4]],
  2: [[0, 82, 6], [6, 81, 2], [8, 79, 4], [12, 77, 4]],
  3: [[0, 76, 6], [6, 77, 2], [8, 73, 4], [12, 76, 4]],
};
const SWIFT_BASS = new Set([0, 3, 6, 8, 11, 14]);
const SWIFT_FIGURE = [1, 2, 3, 2, 1, 3, 2, 3];

const SWIFT_TRACK: Track = {
  level: 0.95,
  stepSeconds: 60 / 152 / 4,
  steps: 16,
  bars: 8,
  chords: SWIFT_CHORDS,
  play(music, step, bar, _pass, phase) {
    const chord = SWIFT_CHORDS[bar];
    const { stepSeconds } = SWIFT_TRACK;
    // Bajo a contratiempo, que empuja siempre hacia delante.
    if (SWIFT_BASS.has(step)) music.spiccato(chord[0], 0.17, 850, 0.24);
    if (phase === 2 || step % 2 === 0) {
      const note = chord[SWIFT_FIGURE[step % 8]] + (step % 4 === 2 ? 12 : 0);
      music.spiccato(note, step % 4 === 0 ? 0.075 : 0.048, 2900, 0.15);
    }
    if (step === 0 || step === 6 || step === 10) music.drum(150, 48, 0.26, 0.42);
    if (step === 4 || step === 12) music.hiss("bandpass", 1900, 0.15, 0.2);
    if (phase === 2 && (step === 7 || step === 13 || step === 15)) music.hiss("bandpass", 2300, 0.08, 0.1);
    if (phase === 2 ? step % 2 === 0 : step % 4 === 2) music.hiss("highpass", 8200, 0.05, 0.055);
    if (bar % 4 === 3 && step >= 10) music.drum(210 - step * 6, 80, 0.2, 0.28);
    if (step === 0) {
      music.strings(chord.slice(1).map((note) => note - 12), stepSeconds * 15, 0.026, 1300, 0.2);
      if (phase === 2) music.choir([chord[1], chord[3]], stepSeconds * 14, 0.045, "a", 0.15);
      if (bar % 4 === 0) music.hiss("highpass", 5200, 1.6, 0.11);
    }
    if (phase === 1) return;
    playMelody(SWIFT_MELODY, bar % 4, step, (note, length) => {
      music.strings([note, note - 12], length * stepSeconds * 0.9, 0.05, 3400, 0.03);
    });
  },
};

// --- Caballero colosal: do menor en doce por ocho, a 84 pulsaciones. Una marcha coja en las cuerdas graves
// --- y, encima, el tema de su montaña en las trompas. En la segunda fase sube un tono y entran el coro, las
// --- cuerdas agudas y los tambores grandes -------------------------------------------------------------

/** El bajo y tres voces. Las voces no bajan del sol central: más juntas y más graves, se embarran. */
const COLOSSAL_CHORDS: readonly Chord[] = [
  [36, 55, 60, 63], [32, 56, 60, 63], [41, 56, 60, 65], [31, 55, 59, 62],
  [36, 55, 60, 63], [39, 55, 58, 63], [37, 56, 61, 65], [31, 55, 59, 62],
  [32, 56, 60, 63], [34, 58, 62, 65], [36, 55, 60, 63], [31, 55, 58, 62],
  [41, 56, 60, 65], [32, 56, 60, 63], [37, 56, 61, 65], [31, 55, 59, 65],
];
const COLOSSAL_MELODY: Melody = {
  0: [[0, 60, 6], [6, 67, 3], [9, 65, 3]],
  1: [[0, 63, 6], [6, 60, 3], [9, 62, 2], [11, 63, 1]],
  2: [[0, 65, 6], [6, 68, 3], [9, 67, 2], [11, 65, 1]],
  3: [[0, 67, 9], [9, 59, 3]],
  4: [[0, 60, 6], [6, 67, 3], [9, 72, 3]],
  5: [[0, 70, 6], [6, 68, 3], [9, 67, 3]],
  6: [[0, 65, 6], [6, 68, 6]],
  7: [[0, 67, 6], [6, 65, 3], [9, 62, 3]],
  // El tema se abre y sube.
  8: [[0, 72, 6], [6, 75, 5], [11, 74, 1]],
  9: [[0, 74, 6], [6, 70, 6]],
  10: [[0, 75, 3], [3, 74, 3], [6, 72, 6]],
  11: [[0, 70, 6], [6, 67, 6]],
  12: [[0, 68, 6], [6, 72, 3], [9, 70, 3]],
  13: [[0, 68, 3], [3, 67, 3], [6, 63, 6]],
  14: [[0, 65, 6], [6, 68, 3], [9, 73, 3]],
  15: [[0, 71, 9], [9, 67, 3]],
};
/** Voz que toca cada paso de los tresillos. */
const COLOSSAL_FIGURE = [0, 1, 2, 1, 2, 1, 0, 1, 2, 1, 2, 1];

const COLOSSAL_TRACK: Track = {
  level: 0.82,
  stepSeconds: 60 / 84 / 3,
  steps: 12,
  bars: 16,
  chords: COLOSSAL_CHORDS,
  play(music, step, bar, pass, phase) {
    const { stepSeconds } = COLOSSAL_TRACK;
    const isFierce = phase === 2;
    const lift = isFierce ? 2 : 0;
    const [bass, ...voices] = COLOSSAL_CHORDS[bar].map((note) => note + lift);
    const isOpen = bar >= 8;
    if (step === 0) {
      music.drone(bass, stepSeconds * 11, 0.13);
      music.strings(voices, stepSeconds * 11.4, 0.02, isFierce ? 2300 : 1700, 0.18);
      if (isFierce || isOpen) music.choir(voices, stepSeconds * 11, isFierce ? 0.034 : 0.026, "o", 0.4);
    }
    // La marcha: paso largo, paso corto.
    if (step % 3 === 0) music.spiccato(bass + 12, step === 0 ? 0.17 : 0.13, 820, 0.34);
    if (step % 3 === 2) music.spiccato(bass + 12, 0.075, 700, 0.18);
    const inner = voices[COLOSSAL_FIGURE[step]];
    if (isFierce) music.spiccato(inner + 12, step % 3 === 0 ? 0.062 : 0.042, 3800, 0.17);
    else if (isOpen || pass > 0 || step % 3 === 0) music.spiccato(inner + 12, 0.036, 2900, 0.18);

    if (step === 0 || step === 6) music.drum(96, 42, 0.8, step === 0 ? 0.5 : 0.38);
    if (step === 5 || step === 11) music.drum(112, 50, 0.4, 0.2);
    if (step === 3 || step === 9) music.hiss("bandpass", 1750, 0.17, isFierce ? 0.22 : 0.15);
    if (isFierce && step % 3 === 0) music.taiko(0.27);
    if (isFierce ? step % 3 !== 1 : step % 6 === 5) music.hiss("highpass", 7600, 0.06, 0.05);
    // Redoble al final de cada frase, y platillo y campana al empezar la siguiente.
    if (bar % 4 === 3 && step >= 6) music.drum(150 - step * 6, 58, 0.34, 0.12 + (step - 6) * 0.05);
    if (bar % 8 === 0 && step === 0) {
      music.hiss("highpass", 4600, 2.2, 0.11);
      music.bell(48 + lift, 0.05, 6);
    }
    playMelody(COLOSSAL_MELODY, bar, step, (played, length) => {
      const note = played + lift;
      const seconds = length * stepSeconds * 0.96;
      music.horn([note, note - 12], seconds, 0.058, 0.07);
      if (isFierce) music.choir([note + 12], seconds, 0.055, "a", 0.09);
      // Los violines se suman a la segunda mitad del tema, que es la que sube.
      if (isFierce || isOpen || pass % 2 === 1) music.strings([note + 12], seconds, 0.032, 3400, 0.07);
    });
  },
};

export const BOSS_TRACKS: Record<BossId, Track> = { swiftKnight: SWIFT_TRACK, colossalKnight: COLOSSAL_TRACK };
