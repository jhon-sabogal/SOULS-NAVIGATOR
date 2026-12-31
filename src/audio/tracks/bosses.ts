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

// --- Caballero colosal: do menor a 72 pulsaciones. Metales graves y timbales enormes; en la segunda
// --- fase, yunque, un pulso que no para y un coro -----------------------------------------------------

const COLOSSAL_CHORDS: readonly Chord[] = [
  [36, 43, 48, 51], [36, 43, 48, 51], [32, 39, 44, 48], [31, 38, 43, 47],
  [36, 43, 48, 51], [34, 41, 46, 49], [32, 39, 44, 48], [31, 38, 43, 50],
];
const COLOSSAL_CHOIR = [72, 75, 72, 71, 79, 77, 75, 74];

const COLOSSAL_TRACK: Track = {
  level: 0.72,
  stepSeconds: 60 / 72 / 4,
  steps: 16,
  bars: 8,
  chords: COLOSSAL_CHORDS,
  play(music, step, bar, _pass, phase) {
    const chord = COLOSSAL_CHORDS[bar];
    if (step === 0) {
      music.horn(chord, 2.7, 0.062, 0.3);
      music.strings(chord, 2.9, 0.034, 640, 0.3);
      music.drone(chord[0], 2.8, 0.26);
    }
    // Llamada de los metales.
    if (step === 10 || (step === 14 && phase === 2)) music.horn(chord.slice(1), 0.55, 0.075, 0.05);
    if (step === 0 || step === 10) {
      music.drum(112, 38, 1, 0.6);
      music.hiss("bandpass", 480, 0.16, 0.3);
    }
    if (step === 7 || step === 8) music.drum(130, 48, 0.55, 0.32);
    if (bar % 2 === 1 && step >= 12) music.drum(104 + step, 48, 0.42, 0.2 + (step - 12) * 0.08);
    if (step === 0 && bar % 4 === 0) music.hiss("lowpass", 1700, 2.6, 0.26);
    if (phase === 1) return;
    if (step % 4 === 0) music.taiko(0.4);
    // Yunque.
    if (step === 4 || step === 12) {
      music.bell(91, 0.045, 0.9);
      music.hiss("bandpass", 3400, 0.1, 0.13);
    }
    if (step % 2 === 0) music.spiccato(chord[0], 0.13, 620, 0.32);
    if (step === 0) music.choir([-12, -5, 0].map((interval) => COLOSSAL_CHOIR[bar] + interval), 2.9, 0.06, "a", 0.5);
  },
};

export const BOSS_TRACKS: Record<BossId, Track> = { swiftKnight: SWIFT_TRACK, colossalKnight: COLOSSAL_TRACK };
