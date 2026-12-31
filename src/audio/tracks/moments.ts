import { type Chord, type MelodyNote, playMelody, type Track } from "./Track";

type Melody = Readonly<Record<number, readonly MelodyNote[]>>;

// --- Menú: el tema del juego, primero en el arpa y luego en la flauta con las voces ------------------

const MENU_CHORDS: readonly Chord[] = [
  [38, 53, 57, 62, 64], [34, 53, 58, 62, 69], [43, 55, 58, 62, 69], [33, 52, 57, 62, 64],
  [41, 53, 57, 62, 65], [34, 53, 58, 62, 69], [36, 52, 55, 60, 62], [33, 52, 57, 61, 64],
];
/** Tónica, quinta y descenso: vuelve en la montaña y, en mayor, al vencer. */
const THEME: Melody = {
  0: [[0, 74, 6], [6, 81, 6], [12, 79, 4]],
  1: [[0, 77, 8], [8, 76, 4], [12, 72, 4]],
  2: [[0, 74, 13]],
  4: [[0, 74, 6], [6, 81, 6], [12, 84, 4]],
  5: [[0, 82, 8], [8, 81, 4], [12, 77, 4]],
  6: [[0, 79, 12], [12, 81, 4]],
  7: [[0, 81, 13]],
};
const MENU_ARPEGGIO = [0, 1, 2, 3, 4, 3, 2, 1];

export const MENU_TRACK: Track = {
  level: 0.95,
  stepSeconds: 0.24,
  steps: 16,
  bars: 8,
  chords: MENU_CHORDS,
  play(music, step, bar, pass) {
    const chord = MENU_CHORDS[bar];
    const { stepSeconds } = MENU_TRACK;
    const isFull = pass % 3 === 1;
    if (step % 2 === 0) {
      const index = MENU_ARPEGGIO[step / 2];
      music.harp(chord[index] + (index === 0 ? 12 : 0), step === 0 ? 0.09 : 0.055, 2.2);
    }
    if (step === 0) {
      music.drone(chord[0], stepSeconds * 15, 0.09);
      music.strings(chord.slice(1), stepSeconds * 15, isFull ? 0.018 : 0.011, 1000, 1.4);
      if (isFull && bar >= 4) music.choir([chord[2], chord[4]], stepSeconds * 15, 0.032, "o", 1.5);
    }
    if (step === 8 && bar === 3) music.bell(81, 0.02, 5);
    playMelody(THEME, bar, step, (note, length) => {
      if (isFull) music.flute(note, length * stepSeconds * 0.93, 0.07);
      else if (pass % 3 === 0) music.harp(note, 0.1, 2.6);
    });
  },
};

// --- Muerte: un golpe hondo y una caída de trompas, oscura y breve -----------------------------------

const DEATH_CHORDS: readonly Chord[] = [[38, 45, 50, 51, 57], [34, 46, 50, 53, 58], [33, 45, 49, 52, 57]];

export const DEATH_TRACK: Track = {
  level: 1.1,
  stepSeconds: 0.2,
  steps: 16,
  bars: 3,
  chords: DEATH_CHORDS,
  isOneShot: true,
  play(music, step, bar) {
    const [bass, ...voices] = DEATH_CHORDS[bar];
    if (step === 0) {
      music.drone(bass, 3, 0.2);
      music.strings(voices, bar === 2 ? 1.5 : 3, 0.03, 620, 0.5);
      if (bar === 0) {
        music.drum(72, 24, 2.4, 0.75);
        music.choir([50, 57], 5.6, 0.05, "o", 0.8);
      }
    }
    if (bar === 0 && step === 5) music.horn([57], 0.9, 0.06);
    if (bar === 0 && step === 10) music.horn([56], 0.9, 0.06);
    if (bar === 0 && step === 15) music.horn([53], 1.1, 0.06);
    if (bar === 1 && step === 5) music.horn([50], 1.8, 0.055);
    if (bar === 1 && step === 0) music.drum(64, 28, 1.6, 0.35);
    if (bar !== 2 || step !== 8) return;
    // Cierra en una quinta vacía: ni triste ni alegre, solo final.
    music.strings([38, 45, 50], 3.6, 0.034, 520, 0.6);
    music.bell(62, 0.04, 6);
    music.drum(60, 26, 2, 0.42);
  },
};

// --- Victoria: tres acordes que suben hasta re mayor y el tema, por fin, en modo mayor ----------------

const VICTORY_CHORDS: readonly Chord[] = [
  [34, 53, 58, 62, 65], [36, 55, 60, 64, 67], [38, 57, 62, 66, 69], [38, 57, 62, 66, 69], [31, 55, 59, 62, 66], [38, 57, 62, 66, 69],
];
const VICTORY_MELODY: Melody = {
  0: [[0, 62, 6], [6, 65, 6], [12, 70, 4]],
  1: [[0, 67, 6], [6, 72, 6], [12, 76, 4]],
  2: [[0, 78, 14]],
  3: [[0, 74, 6], [6, 81, 6], [12, 79, 4]],
  4: [[0, 78, 8], [8, 76, 4], [12, 74, 4]],
  5: [[0, 74, 14]],
};

export const VICTORY_TRACK: Track = {
  level: 0.9,
  stepSeconds: 0.19,
  steps: 16,
  bars: 6,
  chords: VICTORY_CHORDS,
  isOneShot: true,
  play(music, step, bar) {
    const chord = VICTORY_CHORDS[bar];
    const { stepSeconds } = VICTORY_TRACK;
    const isBright = bar >= 2;
    if (step === 0) {
      music.drone(chord[0], stepSeconds * 16, 0.14);
      music.strings(chord.slice(1), stepSeconds * (bar === 5 ? 20 : 15.5), 0.026, isBright ? 1900 : 1300, 0.35);
      if (isBright) music.choir(chord.slice(1), stepSeconds * (bar === 5 ? 20 : 15), 0.04, "a", 0.5);
      music.drum(82, 40, 1.4, bar === 2 ? 0.6 : 0.32);
      if (bar === 2 || bar === 5) music.hiss("highpass", 4200, 2.6, 0.05);
    }
    // Redoble y platillo que desembocan en el acorde mayor.
    if (bar === 1 && step >= 8) music.drum(86, 50, 0.3, 0.06 + (step - 8) * 0.035);
    if (bar === 1 && step === 6) music.hiss("highpass", 4600, 2.2, 0.045, 1.8);
    if (isBright && step % 2 === 0) {
      const index = [0, 1, 2, 3, 4, 3, 2, 1][step / 2];
      music.harp(chord[index] + 12, 0.06, 2);
    }
    playMelody(VICTORY_MELODY, bar, step, (note, length) => {
      const seconds = length * stepSeconds * 0.95;
      music.horn([bar < 2 ? note : note - 12], seconds, 0.05);
      if (isBright) music.flute(note, seconds, 0.06);
    });
    if (bar === 5 && step === 8) music.bell(86, 0.03, 6);
  },
};
