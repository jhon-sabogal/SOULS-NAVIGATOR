import type { Instruments } from "../Instruments";
import type { Track } from "./Track";

/** Semitonos sobre la raíz del acorde: la figura de cuerdas que empuja el combate. */
const OSTINATO = [0, 0, 7, 0, 12, 0, 7, 0];

/**
 * Lo que se suma a la música de la zona cuando hay pelea: cuerdas cortas y tambores en su misma
 * tonalidad, así que entra y sale sin cortar nada.
 */
export function playCombatLayer(music: Instruments, track: Track, step: number, bar: number): void {
  const every = track.stepSeconds < 0.2 ? 2 : 1;
  if (step % every !== 0) return;
  const pulse = step / every;
  const beat = pulse % 8;
  const root = 36 + (track.chords[bar][0] % 12);
  music.spiccato(root + 12 + OSTINATO[beat], beat % 4 === 0 ? 0.13 : 0.085, 1900);
  if (pulse % 2 === 0) music.spiccato(root, 0.11, 800, 0.3);
  if (beat === 0) music.taiko(0.46);
  else if (beat === 3 || beat === 6) music.taiko(0.28);
  if (pulse % 2 === 1) music.hiss("highpass", 6200, 0.05, 0.03);
}
