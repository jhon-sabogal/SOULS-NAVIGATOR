import type { Instruments } from "../Instruments";

/** Nota de una melodía: paso en el que empieza, nota MIDI y pasos que dura. */
export type MelodyNote = readonly [step: number, note: number, length: number];

/** De grave a agudo: el bajo y las voces. */
export type Chord = readonly number[];

/** Una composición sobre una rejilla de pasos, que se toca sola compás a compás. */
export interface Track {
  /** Volumen respecto a las demás composiciones. */
  level: number;
  stepSeconds: number;
  /** Pasos de cada compás. */
  steps: number;
  /** Compases antes de repetirse. */
  bars: number;
  /** Acorde de cada compás; la capa de combate se apoya en ellos. */
  chords: readonly Chord[];
  /** Suena una vez y termina. */
  isOneShot?: boolean;
  /** Vueltas seguidas que suena antes de callar durante otra; no calla nunca si se omite. */
  passes?: number;
  /** `pass` cuenta las vueltas desde el último silencio; `phase` es la del jefe. */
  play(music: Instruments, step: number, bar: number, pass: number, phase: 1 | 2): void;
}

/** Notas de la melodía que empiezan en este paso. */
export function playMelody(
  melody: Readonly<Record<number, readonly MelodyNote[]>>,
  bar: number,
  step: number,
  play: (note: number, length: number) => void,
): void {
  for (const [start, note, length] of melody[bar] ?? []) if (start === step) play(note, length);
}
