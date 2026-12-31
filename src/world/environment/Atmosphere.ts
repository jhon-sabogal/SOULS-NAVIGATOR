import type { DirectionalLight, HemisphericLight, Scene, ShadowGenerator, Vector3 } from "@babylonjs/core";
import { damp } from "@/core/MathUtils";
import { reflectMood } from "./MetalPlugin";
import { blendMood, cloneMood, type Mood } from "./Mood";
import { MENU_MOOD } from "./Moods";
import type { Sky } from "./Sky";
import { wind } from "./WindPlugin";

/** Reparte la luz, el color del cielo y la bruma, y pasa de unas zonas a otras con suavidad. */
export class Atmosphere {
  public readonly mood: Mood = cloneMood(MENU_MOOD);
  /** Dirección en la que está el sol. */
  public readonly towardsSun: Vector3;
  private seconds = 0;

  constructor(
    private readonly scene: Scene,
    private readonly ambient: HemisphericLight,
    private readonly sun: DirectionalLight,
    private readonly shadows: ShadowGenerator,
    private readonly sky: Sky,
  ) {
    this.towardsSun = sun.direction.scale(-1).normalize();
    this.apply();
  }

  /** Segundos de ambiente transcurridos: nubes, olas y viento. */
  public get time(): number {
    return this.seconds;
  }

  /** `rate` es la rapidez del cambio: 1 tarda unos tres segundos. */
  public update(dt: number, target: Mood, rate: number): void {
    this.seconds += dt;
    blendMood(this.mood, target, damp(rate, dt));
    this.apply();
  }

  public snapTo(mood: Mood): void {
    blendMood(this.mood, mood, 1);
    this.apply();
  }

  private apply(): void {
    const { mood, scene, ambient, sun } = this;
    sun.diffuse.copyFrom(mood.sun);
    sun.specular.copyFrom(mood.sun);
    sun.intensity = mood.sunIntensity;
    ambient.diffuse.copyFrom(mood.ambient);
    ambient.groundColor.copyFrom(mood.ground);
    ambient.intensity = mood.ambientIntensity;
    this.shadows.setDarkness(mood.shadowDarkness);
    scene.fogColor.copyFrom(mood.horizon);
    scene.fogDensity = mood.fogDensity;
    reflectMood(mood, this.towardsSun);
    wind.time = this.seconds;
    this.sky.update(this.seconds, mood, this.towardsSun);
  }
}
