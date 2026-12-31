import type { AudioChannel } from "../AudioGraph";
import type { Synth } from "../Synth";

/** Cómo debe sonar esta vez. */
export interface SoundCue {
  /** Pequeña variación de tono, para que los sonidos repetidos no sean idénticos. */
  pitch: number;
  /** De 0 a 1: fuerza de un golpe, peso del que pisa… */
  power: number;
  /** Segundos que dura la preparación a la que acompaña. */
  seconds: number;
}

export interface Sound {
  /** Metros a los que deja de oírse; 34 si se omite. */
  reach?: number;
  /** Canal por el que suena; "effects" si se omite. */
  channel?: AudioChannel;
  /** La música baja mientras dura: hay que oírlo siempre. */
  ducksMusic?: boolean;
  play: (synth: Synth, cue: SoundCue) => void;
}
