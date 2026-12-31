import type { Instruments } from "../Instruments";
import { type Chord, type MelodyNote, playMelody, type Track } from "./Track";

type Melody = Readonly<Record<number, readonly MelodyNote[]>>;

const FLUTE_GAIN = 0.07;

function playFlute(music: Instruments, melody: Melody, bar: number, step: number, stepSeconds: number, gain = FLUTE_GAIN): void {
  playMelody(melody, bar, step, (note, length) => music.flute(note, length * stepSeconds * 0.92, gain));
}

// --- Costa: abierta y tranquila. Sol mayor con aire lidio; el arpa sube y baja como las olas --------

const COAST_CHORDS: readonly Chord[] = [
  [43, 59, 62, 66, 69], [48, 59, 64, 66, 67], [47, 62, 67, 69, 74], [38, 57, 64, 66, 71],
  [40, 59, 62, 66, 67], [36, 59, 62, 64, 67], [45, 60, 64, 67, 71], [38, 60, 62, 67, 69],
];
const COAST_MELODY: Melody = {
  1: [[4, 76, 3], [7, 78, 2], [9, 79, 5]],
  2: [[2, 74, 9]],
  3: [[6, 71, 3], [9, 74, 3]],
  4: [[0, 76, 10]],
  5: [[3, 79, 3], [6, 78, 3], [9, 76, 3]],
  6: [[0, 74, 5], [5, 72, 2], [7, 71, 5]],
  7: [[0, 69, 10]],
};

export const COAST_TRACK: Track = {
  level: 0.7,
  stepSeconds: 0.285,
  steps: 12,
  bars: 8,
  chords: COAST_CHORDS,
  passes: 3,
  play(music, step, bar, pass) {
    const chord = COAST_CHORDS[bar];
    const wave = [chord[0], chord[1], chord[2], chord[3], chord[4], chord[2] + 12, chord[4], chord[3], chord[2], chord[1], chord[2], chord[3]];
    const swell = Math.sin(((step + 1) / 13) * Math.PI);
    music.harp(wave[step], 0.045 + 0.05 * swell, 2.2);
    const { stepSeconds } = COAST_TRACK;
    if (step === 0) {
      music.drone(chord[0], stepSeconds * 11, 0.07);
      if (pass > 0) music.strings([chord[2], chord[4]], stepSeconds * 11.5, 0.022, 1300, 1.3);
    }
    if (pass > 0) playFlute(music, COAST_MELODY, bar, step, stepSeconds);
  },
};

// --- Isla abandonada: una tarde preciosa en la que algo no encaja. Re mayor con acordes prestados ----

const ISLET_CHORDS: readonly Chord[] = [
  [38, 57, 62, 64, 66], [43, 55, 58, 62, 64], [38, 57, 61, 64, 66], [34, 53, 57, 62, 64],
  [35, 54, 57, 62, 66], [43, 55, 58, 62, 64], [33, 52, 55, 62, 64], [33, 52, 55, 58, 61],
];
const ISLET_MELODY: Melody = {
  0: [[3, 78, 6], [9, 76, 3]],
  1: [[0, 74, 5], [6, 70, 6]],
  2: [[3, 73, 3], [6, 76, 5]],
  3: [[0, 77, 8], [9, 76, 3]],
  4: [[0, 74, 9]],
  5: [[3, 70, 3], [6, 74, 5]],
  6: [[0, 76, 9]],
  7: [[0, 73, 5], [6, 70, 6]],
};
/** Arpegio que se mece; los huecos dejan oír las olas. */
const ISLET_ROCKING: Readonly<Record<number, number>> = { 0: 0, 2: 2, 3: 3, 5: 4, 6: 1, 8: 3, 9: 2 };

export const ISLET_TRACK: Track = {
  level: 0.85,
  stepSeconds: 0.262,
  steps: 12,
  bars: 8,
  chords: ISLET_CHORDS,
  passes: 3,
  play(music, step, bar, pass) {
    const chord = ISLET_CHORDS[bar];
    const { stepSeconds } = ISLET_TRACK;
    const pluck = ISLET_ROCKING[step];
    if (pluck !== undefined) music.harp(chord[pluck] + (pluck === 0 ? 12 : 0), step === 0 ? 0.085 : 0.055, 2.6);
    if (step === 0) {
      music.drone(chord[0], stepSeconds * 11.5, 0.085);
      // Las cuerdas solo asoman en los acordes que enturbian la tarde.
      if (bar % 2 === 1) music.strings([chord[2], chord[3]], stepSeconds * 11.5, 0.02, 950, 1.6);
      if (pass > 0 && bar >= 5) music.choir([chord[1], chord[3]], stepSeconds * 11.5, 0.022, "u", 1.8);
    }
    if (step === 9 && (bar === 3 || bar === 7)) music.bell(chord[4] + 24, 0.016, 5);
    if (pass > 0) playFlute(music, ISLET_MELODY, bar, step, stepSeconds, 0.055);
  },
};

// --- Llanura y círculo de piedras: un camino por delante. Re mixolidio, laúd y percusión suave ------

const PLAINS_CHORDS: readonly Chord[] = [
  [38, 57, 62, 64, 66], [38, 55, 60, 64, 67], [43, 55, 59, 62, 67], [38, 57, 62, 66, 69],
  [35, 57, 59, 62, 66], [43, 55, 59, 62, 64], [40, 55, 59, 62, 67], [33, 55, 57, 62, 64],
];
const PLAINS_MELODY: Melody = {
  0: [[0, 78, 6], [6, 76, 2], [8, 74, 4], [12, 76, 4]],
  1: [[0, 79, 8], [8, 76, 4], [12, 72, 4]],
  2: [[0, 74, 6], [6, 71, 2], [8, 74, 8]],
  3: [[0, 69, 12]],
  4: [[0, 74, 4], [4, 78, 4], [8, 83, 8]],
  5: [[0, 81, 6], [6, 79, 2], [8, 74, 8]],
  6: [[0, 76, 6], [6, 79, 2], [8, 78, 4], [12, 76, 4]],
  7: [[0, 76, 14]],
};
const PLAINS_PLUCKS: Readonly<Record<number, number>> = { 0: 0, 3: 1, 6: 2, 8: 4, 10: 3, 12: 2, 14: 1 };

export const PLAINS_TRACK: Track = {
  level: 0.8,
  stepSeconds: 0.172,
  steps: 16,
  bars: 8,
  chords: PLAINS_CHORDS,
  passes: 4,
  play(music, step, bar, pass) {
    const chord = PLAINS_CHORDS[bar];
    const { stepSeconds } = PLAINS_TRACK;
    const pluck = PLAINS_PLUCKS[step];
    if (pluck !== undefined) music.harp(chord[pluck] + (pluck === 0 ? 12 : 0), step === 0 ? 0.1 : 0.06, 1.3);
    if (step === 0) {
      music.drone(chord[0], stepSeconds * 15, 0.08);
      if (pass > 0) music.strings([chord[1], chord[3]], stepSeconds * 15.5, 0.02, 1100, 0.8);
    }
    if (pass > 0) {
      if (step === 0) music.drum(98, 62, 0.35, 0.16);
      if (step === 6 || step === 10) music.drum(128, 88, 0.2, 0.07);
      if (step === 4 || step === 12) music.hiss("highpass", 5200, 0.07, 0.014);
    }
    // La flauta calla en una de cada dos vueltas.
    if (pass % 2 === 1) playFlute(music, PLAINS_MELODY, bar, step, stepSeconds, 0.06);
  },
};

// --- Valle: misterioso. La dórico; flauta grave, voces lejanas y muchos silencios -------------------

const VALLEY_CHORDS: readonly Chord[] = [
  [45, 52, 59, 60, 64], [41, 52, 57, 59, 64], [45, 52, 59, 60, 67], [43, 52, 55, 59, 66],
  [38, 54, 57, 60, 64], [41, 52, 57, 59, 64], [40, 55, 59, 60, 64], [40, 52, 57, 59, 62],
];
const VALLEY_MELODY: Melody = {
  0: [[4, 76, 5], [10, 74, 2], [12, 72, 4]],
  1: [[0, 71, 11]],
  2: [[4, 72, 4], [8, 71, 4], [12, 67, 4]],
  3: [[0, 69, 6], [6, 66, 9]],
  4: [[0, 69, 4], [4, 72, 4], [8, 76, 8]],
  5: [[0, 71, 13]],
  6: [[2, 67, 5], [8, 64, 8]],
};
const VALLEY_PLUCKS: Readonly<Record<number, number>> = { 0: 0, 3: 2, 6: 3, 10: 4, 13: 2 };

export const VALLEY_TRACK: Track = {
  level: 0.85,
  stepSeconds: 0.24,
  steps: 16,
  bars: 8,
  chords: VALLEY_CHORDS,
  passes: 3,
  play(music, step, bar, pass) {
    const chord = VALLEY_CHORDS[bar];
    const { stepSeconds } = VALLEY_TRACK;
    const pluck = VALLEY_PLUCKS[step];
    // Los compases impares respiran.
    if (pluck !== undefined && (bar % 2 === 0 || step < 4)) music.harp(chord[pluck] + (pluck === 0 ? 12 : 0), 0.055, 2.4);
    if (step === 0) {
      music.drone(chord[0], stepSeconds * 15, 0.09);
      if (bar % 4 < 2) music.choir([chord[2], chord[4]], stepSeconds * 15, 0.028, "u", 1.8);
      if (bar % 2 === 0) music.drum(82, 50, 0.6, 0.13);
    }
    if (step === 8 && bar % 4 === 3) music.bell(chord[4] + 24, 0.018, 5);
    if (pass > 0) playFlute(music, VALLEY_MELODY, bar, step, stepSeconds, 0.06);
  },
};

// --- Montaña: solemne. Do menor; el tema del juego en las trompas, timbales y voces -----------------

const MOUNTAIN_CHORDS: readonly Chord[] = [
  [36, 51, 55, 60, 62], [32, 51, 56, 60, 67], [41, 53, 56, 60, 67], [31, 50, 55, 60, 62],
  [39, 51, 55, 60, 63], [32, 51, 56, 60, 67], [34, 50, 53, 58, 60], [31, 50, 55, 59, 62],
];
const MOUNTAIN_MELODY: Melody = {
  0: [[0, 60, 6], [6, 67, 6], [12, 65, 4]],
  1: [[0, 63, 8], [8, 62, 4], [12, 58, 4]],
  2: [[0, 60, 13]],
  4: [[0, 60, 6], [6, 67, 6], [12, 70, 4]],
  5: [[0, 68, 8], [8, 67, 4], [12, 63, 4]],
  6: [[0, 65, 12], [12, 67, 4]],
  7: [[0, 67, 13]],
};

export const MOUNTAIN_TRACK: Track = {
  level: 1,
  stepSeconds: 0.262,
  steps: 16,
  bars: 8,
  chords: MOUNTAIN_CHORDS,
  passes: 3,
  play(music, step, bar, pass) {
    const chord = MOUNTAIN_CHORDS[bar];
    const { stepSeconds } = MOUNTAIN_TRACK;
    if (step === 0) {
      music.drone(chord[0], stepSeconds * 15, 0.12);
      music.strings(chord.slice(1), stepSeconds * 15, 0.017, 820, 1.4);
      if (bar % 2 === 0) music.drum(74, 44, 1.1, 0.26);
      if (pass > 0 && bar >= 4) music.choir([chord[1], chord[3]], stepSeconds * 15, 0.03, "o", 1.6);
    }
    // Redoble que lleva de nuevo al principio.
    if (bar % 4 === 3 && step >= 12) music.drum(80, 48, 0.4, 0.05 + (step - 12) * 0.03);
    if (pass % 2 === 0) return;
    playMelody(MOUNTAIN_MELODY, bar, step, (note, length) => music.horn([note], length * stepSeconds * 0.94, 0.05));
  },
};

// --- Ruinas: antiguo y olvidado. Re frigio; notas largas, voces y campanas ---------------------------

const RUINS_CHORDS: readonly Chord[] = [
  [38, 50, 57, 62], [38, 50, 57, 62], [39, 51, 58, 63], [39, 51, 58, 63],
  [38, 50, 57, 65], [38, 50, 57, 65], [36, 48, 55, 63], [36, 48, 55, 60],
];
const RUINS_LYRE: Melody = {
  0: [[6, 62, 3], [9, 63, 2], [11, 57, 5]],
  2: [[4, 58, 4], [8, 60, 3], [11, 63, 4]],
  4: [[2, 62, 3], [5, 65, 3], [8, 63, 3], [12, 62, 4]],
  6: [[3, 60, 4], [7, 55, 4], [11, 63, 4]],
};
const RUINS_BELLS: Melody = { 1: [[4, 81, 0]], 3: [[8, 82, 0]], 5: [[2, 86, 0]], 7: [[10, 75, 0]] };

export const RUINS_TRACK: Track = {
  level: 0.9,
  stepSeconds: 0.3,
  steps: 16,
  bars: 8,
  chords: RUINS_CHORDS,
  passes: 2,
  play(music, step, bar, pass) {
    const chord = RUINS_CHORDS[bar];
    const { stepSeconds } = RUINS_TRACK;
    if (step === 0 && bar % 2 === 0) {
      music.drone(chord[0], stepSeconds * 30, 0.13);
      music.choir(chord.slice(1), stepSeconds * 29, 0.036, pass === 0 ? "u" : "o", 2.8);
      if (bar % 4 === 0) music.drum(66, 38, 1.4, 0.24);
    }
    playMelody(RUINS_LYRE, bar, step, (note) => music.harp(note, 0.075, 3));
    playMelody(RUINS_BELLS, bar, step, (note) => music.bell(note, 0.022, 6));
  },
};
