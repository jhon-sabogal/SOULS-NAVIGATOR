import { Vector3 } from "@babylonjs/core";
import { getGust } from "@/world/environment/WindPlugin";
import type { HeightMap } from "@/world/island/HeightMap";
import type { AudioGraph } from "../AudioGraph";
import type { AudioManager } from "../AudioManager";
import type { NatureSound } from "../sounds/nature";
import { createFlameLayer, createInsectLayer, createNoiseLayer, type Layer } from "./Layers";
import { getSoundscape, type Soundscape } from "./Soundscapes";
import { findRiver, findShore, ROCKFALL_SPOTS, type Source } from "./Surroundings";

/** Qué está pasando, para saber cuánto debe oírse la isla. */
export interface AmbienceCue {
  position: Vector3;
  isInCombat?: boolean;
  /** Duelo con un jefe: solo queda el viento. */
  isInDuel?: boolean;
  isPaused?: boolean;
}

type LayerName = "sea" | "wash" | "wind" | "howl" | "hollow" | "leaves" | "insects" | "river" | "ripple" | "flame";

/** Animales: callan en cuanto empieza una pelea. */
const ANIMALS: ReadonlySet<NatureSound> = new Set([
  "gull", "songbird", "forestBird", "parrot", "raven", "frog", "eagle", "farCreature", "seaCreature",
]);
/** Distancia a la que se oye cada cosa y altura a la que está. */
const EVENT_PLACES: Partial<Record<NatureSound, { min: number; max: number; height: number }>> = {
  gull: { min: 18, max: 55, height: 16 },
  eagle: { min: 40, max: 90, height: 45 },
  farCreature: { min: 110, max: 170, height: 20 },
  seaCreature: { min: 90, max: 150, height: 0 },
  parrot: { min: 12, max: 34, height: 8 },
  raven: { min: 16, max: 40, height: 9 },
  frog: { min: 6, max: 18, height: 0 },
};
const DEFAULT_PLACE = { min: 9, max: 30, height: 5 };

/** El mundo cambia despacio: basta con escucharlo unas cuantas veces por segundo. */
const TICK_SECONDS = 0.1;
const SURVEY_SECONDS = 0.5;
const FLAME_REACH = 13;

/** El fondo vivo de la isla: mar, viento, hojas, río e insectos, y lo que suena de vez en cuando. */
export class Ambience {
  private layers: Record<LayerName, Layer> | null = null;
  private soundscape: Soundscape | null = null;
  private shore: Source | null = null;
  private river: Source | null = null;
  private seconds = 0;
  private tickTime = 0;
  private surveyTime = 0;
  private waveTime = 1;
  /** Cuánto se oye todo; baja en los combates y en la pausa. */
  private presence = 0;

  constructor(
    private readonly audio: AudioManager,
    private readonly heights: HeightMap,
    /** Hogueras, braseros y faroles, cuya llama zumba. */
    private readonly flames: readonly Vector3[],
  ) {}

  /** `rawDelta` es tiempo real: el viento sigue durante la cámara lenta. */
  public update(rawDelta: number, cue: AmbienceCue): void {
    const { graph } = this.audio;
    if (!graph) return;
    this.tickTime += rawDelta;
    if (this.tickTime < TICK_SECONDS) return;
    const dt = this.tickTime;
    this.tickTime = 0;
    this.seconds += dt;

    this.surveyTime -= dt;
    if (this.surveyTime <= 0 || !this.soundscape) {
      this.surveyTime = SURVEY_SECONDS;
      this.survey(graph, cue.position);
    }
    const target = cue.isPaused ? 0.35 : cue.isInDuel ? 0.45 : cue.isInCombat ? 0.7 : 1;
    this.presence += (target - this.presence) * Math.min(1, dt * 1.6);
    this.layers ??= createLayers(graph);
    this.mix(this.layers, cue.position);
    if (!cue.isPaused) this.playEvents(dt, cue);
  }

  public dispose(): void {
    if (this.layers) for (const layer of Object.values(this.layers)) layer.stop();
    this.layers = null;
  }

  /** Mira qué hay alrededor y ajusta cuánto resuena el lugar. */
  private survey({ context, placeHall, placeEcho }: AudioGraph, position: Vector3): void {
    this.soundscape = getSoundscape(position.x, position.z);
    this.shore = findShore(this.heights, position);
    this.river = findRiver(position);
    placeHall.gain.setTargetAtTime(this.soundscape.hall, context.currentTime, 0.6);
    placeEcho.gain.setTargetAtTime(this.soundscape.echo, context.currentTime, 0.6);
  }

  private mix(layers: Record<LayerName, Layer>, position: Vector3): void {
    const { soundscape, shore, river, presence, seconds } = this;
    if (!soundscape) return;
    const gust = getGust(position.x, position.z);
    // El viento nunca es constante: una variación lenta encima de las ráfagas.
    const breeze = 0.75 + 0.25 * Math.sin(seconds * 0.23) * Math.sin(seconds * 0.11 + 2);
    layers.wind.set(presence * soundscape.wind * breeze * (0.24 + 0.2 * gust), 0, 0.75 + 0.55 * gust);
    layers.howl.set(presence * soundscape.howl * breeze * (0.05 + 0.34 * gust ** 2), Math.sin(seconds * 0.17) * 0.5, 0.8 + 0.5 * gust);
    layers.hollow.set(presence * soundscape.hollow * (0.24 + 0.44 * gust), Math.sin(seconds * 0.13) * 0.4, 0.92 + 0.16 * gust);
    layers.leaves.set(presence * soundscape.leaves * (0.014 + 0.12 * gust ** 1.5), Math.sin(seconds * 0.31) * 0.35, 0.85 + 0.3 * gust);
    layers.insects.set(presence * soundscape.insects * 0.011);

    const sea = shore ? getCloseness(shore, 95) : 0;
    // Cada ola sube por la orilla y se retira.
    const swell = Math.max(0, Math.sin(seconds * 0.92)) ** 2;
    layers.sea.set(presence * sea * (0.33 + 0.12 * swell), this.getPan(shore, position) * 0.5);
    layers.wash.set(presence * (shore ? getCloseness(shore, 30) : 0) * (0.018 + 0.075 * swell), this.getPan(shore, position));

    const water = river ? getCloseness(river, 34) : 0;
    const force = 0.35 + 0.65 * (river?.roughness ?? 0);
    const side = this.getPan(river, position);
    layers.river.set(presence * water * force * 0.17, side);
    // El borboteo salta al azar de un tono a otro.
    layers.ripple.set(presence * water * (0.06 + 0.2 * Math.random()), side, 0.75 + 0.6 * Math.random());

    const flame = this.flames.reduce((a, b) =>
      Vector3.DistanceSquared(a, position) < Vector3.DistanceSquared(b, position) ? a : b,
    );
    const distance = Vector3.Distance(flame, position);
    const warmth = Math.max(0, 1 - distance / FLAME_REACH) ** 2;
    const pulse = 0.85 + 0.15 * Math.sin(seconds * 3);
    layers.flame.set(presence * warmth * pulse * 0.085, this.getPan({ position: flame, distance, roughness: 0 }, position));
  }

  private playEvents(dt: number, { position, isInCombat, isInDuel }: AmbienceCue): void {
    if (isInDuel || !this.soundscape) return;
    this.waveTime -= dt;
    if (this.waveTime <= 0) {
      this.waveTime = 4 + Math.random() * 4.5;
      if (this.shore) this.audio.play("waveCrash", { position: this.shore.position, power: this.shore.roughness });
    }
    for (const [name, perMinute] of Object.entries(this.soundscape.events) as [NatureSound, number][]) {
      if (Math.random() > (perMinute / 60) * dt) continue;
      if (isInCombat && ANIMALS.has(name)) continue;
      const place = name === "rockfall" ? this.findRockfall(position) : this.choosePlace(name, position);
      if (place) this.audio.play(name, { position: place });
    }
  }

  private choosePlace(name: NatureSound, { x, y, z }: Vector3): Vector3 {
    const { min, max, height } = EVENT_PLACES[name] ?? DEFAULT_PLACE;
    const angle = Math.random() * Math.PI * 2;
    const distance = min + Math.random() * (max - min);
    return new Vector3(x + Math.cos(angle) * distance, y + height, z + Math.sin(angle) * distance);
  }

  /** Las piedras no caen en cualquier parte: la ladera más cercana de las que se desprenden. */
  private findRockfall(position: Vector3): Vector3 | null {
    const nearby = ROCKFALL_SPOTS.filter((spot) => Vector3.Distance(spot, position) < 90);
    return nearby[Math.floor(Math.random() * nearby.length)] ?? null;
  }

  private getPan(source: Source | null, position: Vector3): number {
    return source ? this.audio.getPan(source.position.subtract(position), source.distance) : 0;
  }
}

function getCloseness({ distance }: Source, reach: number): number {
  return Math.max(0, 1 - distance / reach) ** 2;
}

function createLayers(graph: AudioGraph): Record<LayerName, Layer> {
  return {
    sea: createNoiseLayer(graph, { source: "rumble", filter: "lowpass", frequency: 620, q: 0.3 }),
    wash: createNoiseLayer(graph, { source: "noise", filter: "bandpass", frequency: 1900, q: 0.4 }),
    wind: createNoiseLayer(graph, { source: "rumble", filter: "bandpass", frequency: 430, q: 0.5 }),
    howl: createNoiseLayer(graph, { source: "noise", filter: "bandpass", frequency: 640, q: 11 }),
    hollow: createNoiseLayer(graph, { source: "rumble", filter: "bandpass", frequency: 247, q: 9 }),
    leaves: createNoiseLayer(graph, { source: "noise", filter: "bandpass", frequency: 4300, q: 0.5 }),
    insects: createInsectLayer(graph),
    river: createNoiseLayer(graph, { source: "noise", filter: "bandpass", frequency: 950, q: 0.5 }),
    ripple: createNoiseLayer(graph, { source: "noise", filter: "bandpass", frequency: 620, q: 5 }),
    flame: createFlameLayer(graph),
  };
}
