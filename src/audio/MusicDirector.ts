import type { BossId, BossPhase } from "@/enemies/bosses/BossTypes";
import type { SectorId } from "@/world/island/IslandLayout";
import type { AudioGraph } from "./AudioGraph";
import { Instruments } from "./Instruments";
import { BOSS_TRACKS } from "./tracks/bosses";
import { playCombatLayer } from "./tracks/combatLayer";
import { COAST_TRACK, ISLET_TRACK, MOUNTAIN_TRACK, PLAINS_TRACK, RUINS_TRACK, VALLEY_TRACK } from "./tracks/exploration";
import { DEATH_TRACK, MENU_TRACK, VICTORY_TRACK } from "./tracks/moments";
import type { Track } from "./tracks/Track";

type RegionTheme = "coast" | "islet" | "plains" | "valley" | "mountain" | "ruins";
export type MusicTheme = RegionTheme | BossId | "menu" | "death" | "victory";

/** Lo que pide la escena en este momento. */
export interface MusicCue {
  /** null: silencio. */
  theme: MusicTheme | null;
  /** Fase del jefe; la segunda empieza en un compás nuevo. */
  phase?: BossPhase;
  isInCombat?: boolean;
  /** Suena apagada: en la pausa, un poco; mientras un jefe se transforma, como tras una pared. */
  veil?: "pause" | "wall";
}

const TRACKS: Record<MusicTheme, Track> = {
  coast: COAST_TRACK,
  islet: ISLET_TRACK,
  plains: PLAINS_TRACK,
  valley: VALLEY_TRACK,
  mountain: MOUNTAIN_TRACK,
  ruins: RUINS_TRACK,
  menu: MENU_TRACK,
  death: DEATH_TRACK,
  victory: VICTORY_TRACK,
  ...BOSS_TRACKS,
};

/** Las arenas suenan como lo que son hasta que despierta su jefe. */
export const ZONE_THEMES: Record<SectorId, MusicTheme> = {
  coast: "coast",
  plains: "plains",
  farm: "plains",
  valley: "valley",
  mountain: "mountain",
  colossusArena: "mountain",
  ruins: "ruins",
  cloister: "ruins",
  swiftArena: "islet",
};

/** Segundos que tarda en apagarse lo que sonaba antes; los que no están aquí entran despacio. */
const QUICK_ENTRANCES: Partial<Record<MusicTheme, number>> = {
  menu: 2,
  death: 0.6,
  victory: 0.6,
  swiftKnight: 0.8,
  colossalKnight: 1,
};
const FADE_SECONDS = 3.2;

const CUTOFFS = { open: 19000, pause: 1500, wall: 420 } as const;

/** Se programan las notas con esta antelación, para que un tirón no corte la música. */
const LOOKAHEAD_SECONDS = 0.3;
/** Hay que llevar este tiempo en una región para que cambie la música. */
const SETTLE_SECONDS = 4;
/** Al salir de un combate, los tambores aún tardan un poco en irse. */
const COMBAT_TAIL_SECONDS = 6;

/** Una composición sonando, con su propio volumen para poder cruzarla con la siguiente. */
interface Session {
  track: Track;
  volume: readonly GainNode[];
  combatVolume: readonly GainNode[];
  main: Instruments;
  combat: Instruments;
  step: number;
  nextTime: number;
}

/**
 * Elige y toca la música sobre la marcha: una composición por región, una capa que se suma en los
 * combates, un tema por jefe y los de la muerte y la victoria.
 */
export class MusicDirector {
  private theme: MusicTheme | null = null;
  private session: Session | null = null;
  /** Región recién pisada, a la espera de que el jugador se quede en ella. */
  private candidate: { theme: MusicTheme; since: number } | null = null;
  /** Filtros por los que pasa todo: el sonido directo y el de la sala. */
  private filters: readonly BiquadFilterNode[] | null = null;
  private cutoff: number = CUTOFFS.open;
  private phase: BossPhase = 1;
  private combatEnd = -Infinity;

  constructor(private readonly getGraph: () => AudioGraph | null) {}

  /** Sigue a la escena y programa las notas que vienen; hay que llamarlo en cada fotograma. */
  public update({ theme, phase = 1, isInCombat = false, veil }: MusicCue): void {
    const graph = this.getGraph();
    if (!graph) return;
    const now = graph.context.currentTime;
    this.filters ??= this.createFilters(graph);
    this.setCutoff(this.filters, veil ? CUTOFFS[veil] : CUTOFFS.open, now);
    this.follow(graph, theme, now);
    if (!this.theme) return;

    this.session ??= this.open(graph, this.filters, TRACKS[this.theme]);
    const { session } = this;
    const { track } = session;
    if (phase !== this.phase) {
      this.phase = phase;
      session.step = 0;
      session.nextTime = now + 0.02;
    }
    this.updateCombat(session, isInCombat, now);
    // Tras una pausa larga se sigue desde ahora, en lugar de tocar de golpe lo atrasado.
    if (session.nextTime < now) session.nextTime = now + 0.05;
    while (session.nextTime < now + LOOKAHEAD_SECONDS) {
      const bars = Math.floor(session.step / track.steps);
      const loop = Math.floor(bars / track.bars);
      if (track.isOneShot && loop > 0) return;
      this.playStep(session, session.step % track.steps, bars % track.bars, loop);
      session.step++;
      session.nextTime += track.stepSeconds;
    }
  }

  private follow(graph: AudioGraph, theme: MusicTheme | null, now: number): void {
    if (theme === this.theme) {
      this.candidate = null;
      return;
    }
    // Pasear por la frontera entre dos regiones no debe cortar la música cada vez.
    if (theme && isRegion(theme) && this.theme && isRegion(this.theme)) {
      if (this.candidate?.theme !== theme) this.candidate = { theme, since: now };
      if (now - this.candidate.since < SETTLE_SECONDS) return;
    }
    this.candidate = null;
    this.theme = theme;
    this.phase = 1;
    this.close(graph, (theme && QUICK_ENTRANCES[theme]) ?? FADE_SECONDS);
  }

  private playStep({ track, main, combat, nextTime }: Session, step: number, bar: number, loop: number): void {
    // Cada pocas vueltas la música calla y se oye la isla.
    const pass = track.passes ? loop % (track.passes + 1) : loop;
    if (!track.passes || pass < track.passes) {
      main.time = nextTime;
      track.play(main, step, bar, pass, this.phase);
    }
    if (track.passes && nextTime < this.combatEnd) {
      combat.time = nextTime;
      playCombatLayer(combat, track, step, bar);
    }
  }

  private updateCombat({ combatVolume }: Session, isInCombat: boolean, now: number): void {
    if (isInCombat) this.combatEnd = now + COMBAT_TAIL_SECONDS;
    else if (now >= this.combatEnd) return;
    for (const { gain } of combatVolume) gain.setTargetAtTime(isInCombat ? 1 : 0, now, isInCombat ? 0.5 : 1.6);
  }

  private open(graph: AudioGraph, filters: readonly BiquadFilterNode[], track: Track): Session {
    const { context } = graph;
    const createVolume = (level: number): [GainNode, GainNode] => {
      const [dry, wet] = filters.map((filter) => {
        const node = context.createGain();
        node.gain.value = level;
        node.connect(filter);
        return node;
      });
      return [dry, wet];
    };
    const volume = createVolume(track.level);
    const combatVolume = createVolume(0);
    return {
      track,
      volume,
      combatVolume,
      main: new Instruments(graph, ...volume),
      combat: new Instruments(graph, ...combatVolume),
      step: 0,
      // Las regiones entran cuando lo anterior ya se está yendo.
      nextTime: context.currentTime + (track.passes ? 1.2 : 0.1),
    };
  }

  private close({ context }: AudioGraph, fadeSeconds: number): void {
    const { session } = this;
    if (!session) return;
    this.session = null;
    const now = context.currentTime;
    const volumes = [...session.volume, ...session.combatVolume];
    for (const { gain } of volumes) {
      gain.cancelScheduledValues(now);
      gain.setTargetAtTime(0, now, fadeSeconds / 4);
    }
    setTimeout(() => {
      session.main.dispose();
      session.combat.dispose();
      for (const node of volumes) node.disconnect();
    }, (fadeSeconds * 1.6 + 1) * 1000);
  }

  private createFilters({ context, channels, musicHall }: AudioGraph): BiquadFilterNode[] {
    return [channels.music, musicHall].map((target) => {
      const filter = context.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.value = this.cutoff;
      filter.connect(target);
      return filter;
    });
  }

  private setCutoff(filters: readonly BiquadFilterNode[], cutoff: number, now: number): void {
    if (cutoff === this.cutoff) return;
    // Al abrirse, de golpe: es el estallido de la segunda fase.
    const seconds = cutoff > this.cutoff ? 0.04 : 0.15;
    this.cutoff = cutoff;
    for (const { frequency } of filters) {
      frequency.cancelScheduledValues(now);
      frequency.setTargetAtTime(cutoff, now, seconds);
    }
  }
}

/** Las regiones se reconocen porque su música calla de vez en cuando. */
function isRegion(theme: MusicTheme): boolean {
  return TRACKS[theme].passes !== undefined;
}
