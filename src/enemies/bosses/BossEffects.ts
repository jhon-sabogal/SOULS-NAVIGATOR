import { Color3, Color4, type Mesh, ParticleSystem, type Scene, type StandardMaterial, Vector3 } from "@babylonjs/core";
import { CombatLight, PARRYABLE, UNPARRYABLE } from "@/characters/CombatLight";
import { createCracks, createCrest, createLane, createRift, createRings, MARK_HEIGHT } from "@/characters/GroundMarks";
import type { HumanoidRig } from "@/characters/HumanoidRig";
import { createLightMaterial } from "@/characters/Materials";
import { getGlowCharge, type GlowSource, WeaponGlow } from "@/characters/WeaponGlow";
import { type TrailSource, WeaponTrail } from "@/characters/WeaponTrail";
import type { AttackRunner } from "@/combat/AttackRunner";
import { damp } from "@/core/MathUtils";
import { createRadialTexture, DOT_STOPS } from "@/systems/RadialTexture";
import type { BossMode, BossSignal } from "./Boss";
import type { BossDefinition, BossPhase, BossStrike } from "./BossTypes";
import type { KnightModel } from "./KnightModels";

export interface BossVisualState {
  mode: BossMode;
  phase: BossPhase;
  attack: AttackRunner | null;
  strike: BossStrike | null;
  isVulnerable: boolean;
  isStunned: boolean;
  isBurning: boolean;
  isHit: boolean;
  /** Retomará la combinación tras el parry. */
  hasPendingStrike: boolean;
  stateProgress: number;
  /** 0 entero, 1 hecho sombra: solo se ve la hoja. */
  shadowLevel: number;
  position: Vector3;
  facing: number;
}

/** La misma corrupción en los dos caballeros; en la segunda fase arde con más fuerza. */
const CORRUPTION: Record<BossPhase, Color3> = {
  1: new Color3(0.62, 0.3, 1),
  2: new Color3(1, 0.26, 0.86),
};
/** Cuánto se tiñe la armadura mientras ataca, de 0 a 1: menos que en los comunes, para no taparla. */
const ATTACK_LIGHT = 0.3;
const WAVE_FADE_SECONDS = 0.35;
const CRACKS_SECONDS = 5;
/** Lo que tarda en cerrarse una grieta que corre por el suelo, y metros entre sus nubes de polvo. */
const RIFT_SECONDS = 2.2;
const RIFT_DUST_GAP = 1.5;
const RIFT_HALF_WIDTH = 0.8;

/** Corrupción, vetas de la hoja, señales en el suelo, ondas, polvo y partículas de un jefe. */
export class BossEffects {
  private readonly combatLight: CombatLight;
  private readonly blade: TrailSource;
  /** La pierna que pisa, de la rodilla al suelo. */
  private readonly foot: GlowSource;
  private readonly trail: WeaponTrail;
  private readonly glow: WeaponGlow;
  private readonly lane: Mesh;
  private readonly circle: Mesh;
  private readonly wave: Mesh;
  private readonly cracks: Mesh;
  private readonly rift: Mesh;
  /** Frente de la grieta: astillas de luz que levanta al correr. */
  private readonly crest: Mesh;
  private readonly aura: ParticleSystem;
  private readonly charge: ParticleSystem;
  private readonly dust: ParticleSystem;
  private readonly energy = new Color3();
  private readonly edge = new Color3();
  private time = 0;
  private waveFade = 0;
  private cracksTime = 0;
  private riftTime = 0;
  /** Metros que llevaba la grieta al levantar la última nube de polvo. */
  private riftDust = 0;
  private fadedOut = 0;

  constructor(
    scene: Scene,
    private readonly definition: BossDefinition,
    private readonly rig: HumanoidRig,
    private readonly model: KnightModel,
  ) {
    const { id, height } = definition;
    const dot = createRadialTexture(`${id}DotTexture`, scene, DOT_STOPS);
    const { shin, ankle } = rig.proportions;
    this.combatLight = new CombatLight(model.armorMaterial.aura, ATTACK_LIGHT);
    this.blade = { node: rig.bones.weapon, ...model.blade };
    this.foot = {
      node: rig.bones.shinR,
      from: shin * 0.4 * height,
      to: (shin + ankle) * height,
      axis: Vector3.DownReadOnly,
      width: 0.12 * height,
    };
    this.trail = new WeaponTrail(`${id}Trail`, scene, this.blade);
    this.glow = new WeaponGlow(`${id}Glow`, scene, dot);
    this.lane = createLane(`${id}Lane`, scene);
    this.circle = createRings(`${id}Circle`, scene, [[0, 0, 0.1], [0.86, 0, 0.2], [0.97, 0, 0.95], [1, 0, 0]]);
    this.wave = createRings(`${id}Wave`, scene, [[0.72, 0, 0], [0.96, 0, 0.7], [1, 0.02, 1], [1.015, 1, 0]]);
    this.cracks = createCracks(`${id}Cracks`, scene, height > 3 ? 23 : 61);
    this.rift = createRift(`${id}Rift`, scene, 37, RIFT_HALF_WIDTH);
    this.crest = createCrest(`${id}Crest`, scene, 19);
    for (const mesh of this.marks) mesh.material = createLightMaterial(`${mesh.name}Mat`, scene);

    this.aura = this.createParticles("Aura", scene, dot, {
      capacity: 260, size: [0.035, 0.11], life: [0.5, 1.3], power: [0.15, 0.6], gravity: 0.9,
    });
    this.charge = this.createParticles("Charge", scene, dot, {
      capacity: 260, size: [0.05, 0.14], life: [0.4, 0.8], power: [2.2, 4.2], gravity: 2,
    });
    this.dust = this.createParticles("Dust", scene, dot, {
      capacity: 220, size: [0.3, 0.75], life: [0.5, 1.3], power: [0.8, 2.6], gravity: -0.5,
    });
    this.dust.blendMode = ParticleSystem.BLENDMODE_STANDARD;
    this.dust.color1 = new Color4(0.72, 0.66, 0.58, 0.4);
    this.dust.color2 = new Color4(0.55, 0.5, 0.47, 0.3);
    this.dust.colorDead = new Color4(0.6, 0.55, 0.5, 0);
    this.dust.emitRate = 0;
    this.dust.manualEmitCount = 0;
  }

  /** Todo lo que dibuja en el suelo. */
  private get marks(): readonly Mesh[] {
    return [this.lane, this.circle, this.wave, this.cracks, this.rift, this.crest];
  }

  /** Compila los shaders por adelantado: el primer aviso de un ataque tiene que verse. */
  public async prepare(): Promise<void> {
    const { marks } = this;
    for (const mark of marks) {
      // Babylon usa otra variante del shader con las mallas estiradas, y así se dibujan siempre.
      mark.scaling.set(2, 1, 2);
      mark.computeWorldMatrix(true);
    }
    await Promise.all([
      this.trail.prepare(),
      this.glow.prepare(),
      ...marks.map((mark) => mark.material?.forceCompilationAsync(mark)),
    ]);
  }

  public update(dt: number, state: BossVisualState): void {
    this.time += dt;
    this.updateMaterials(dt, state);
    this.combatLight.update(dt, state);
    this.updateBlade(dt, state);
    this.updateSigns(state);
    this.updateWave(dt, state);
    this.updateCracks(dt);
    this.updateRift(dt, state);
    this.updateParticles(state);
    this.fadedOut = state.mode === "dying" ? Math.max(0, state.stateProgress - 1) : 0;
    const visibility = 1 - Math.max(this.fadedOut, state.shadowLevel);
    for (const mesh of this.model.armor) {
      // La espada se queda: marca dónde cayó.
      if (mesh.parent !== this.rig.bones.weapon) mesh.visibility = visibility;
    }
    this.model.cape.mesh.visibility = visibility;
  }

  /** Polvo y grietas de cada momento del combate. */
  public onSignal(signal: BossSignal, position: Vector3): void {
    const { isMassive, height } = this.definition;
    switch (signal) {
      case "footstep":
        if (isMassive) this.puff(position, 0.5, 9);
        break;
      case "dash":
      case "leap":
      case "fadeOut":
      case "fadeIn":
      case "swordDrop":
        this.puff(position, 0.4, 16);
        break;
      case "landing":
      case "blade":
      case "stomp":
        this.puff(position, 0.9, 45);
        break;
      case "pound":
        this.puff(position, 1.6, 70);
        this.crackGround(position, 3.4);
        break;
      case "rift":
        this.puff(position, 1.2, 60);
        this.crackGround(position, 2.6);
        this.riftDust = 0;
        break;
      case "quake":
        this.puff(position, 2.2, 110);
        this.crackGround(position, 5.5);
        break;
      case "cataclysm":
        this.puff(position, 2.6, 130);
        this.crackGround(position, 8);
        break;
      case "burst":
        this.puff(position, height * 0.35, 90);
        this.crackGround(position, height * 1.3);
        break;
      case "collapse":
        this.puff(position, height * 0.3, isMassive ? 120 : 45);
        break;
    }
  }

  /** Nube de polvo a ras de suelo. */
  private puff(position: Vector3, radius: number, count: number): void {
    (this.dust.emitter as Vector3).copyFrom(position);
    this.dust.createCylinderEmitter(radius, 0.15, 0.6, 0.2);
    this.dust.manualEmitCount = count;
  }

  /** El suelo se agrieta y tarda unos segundos en cerrarse. */
  private crackGround(position: Vector3, radius: number): void {
    this.cracks.position.set(position.x, position.y + MARK_HEIGHT, position.z);
    this.cracks.scaling.set(radius, 1, radius);
    this.cracks.setEnabled(true);
    this.cracksTime = CRACKS_SECONDS;
  }

  public reset(): void {
    this.trail.clear();
    this.glow.clear();
    this.combatLight.clear();
    for (const mesh of this.marks) mesh.setEnabled(false);
    this.waveFade = 0;
    this.cracksTime = 0;
    this.riftTime = 0;
    this.aura.emitRate = 0;
    this.charge.emitRate = 0;
    for (const mesh of [...this.model.armor, this.model.cape.mesh]) mesh.visibility = 1;
  }

  private updateMaterials(dt: number, state: BossVisualState): void {
    const { energyMaterial, edgeMaterial } = this.model;
    const { attack, strike } = state;

    const pulse = 0.86 + 0.14 * Math.sin(this.time * (state.phase === 2 ? 7 : 3.4));
    const energy = CORRUPTION[state.phase].scale(this.getEnergyLevel(state) * pulse);
    Color3.LerpToRef(this.energy, energy, damp(10, dt), this.energy);
    energyMaterial.emissiveColor.copyFrom(this.energy);

    let edge = CORRUPTION[state.phase].scale(state.mode === "dormant" || state.mode === "defeated" ? 0.18 : 0.4);
    if (state.mode === "dying") edge = edge.scale(Math.max(0, 1 - state.stateProgress * 2));
    if (attack && strike && !usesLeg(strike) && attack.phase !== "recovery") {
      const charge = attack.phase === "windup" ? 0.25 + 0.75 * attack.phaseProgress : 1;
      if (strike.attack.isParryable) edge = PARRYABLE.scale(charge);
      else edge = UNPARRYABLE.scale(charge * (0.8 + 0.2 * Math.sin(this.time * 34)));
    } else if (strike) {
      // Encendido, aún le queda otro golpe; apagado, la combinación ha terminado de verdad.
      const color = strike.attack.isParryable ? PARRYABLE : UNPARRYABLE;
      edge = strike.isLink ? color.scale(0.5) : Color3.Black();
    } else if (state.shadowLevel > 0) {
      edge = CORRUPTION[state.phase].scale(1.2);
    } else if (state.isVulnerable && state.hasPendingStrike) {
      edge = PARRYABLE.scale(0.45 + 0.25 * Math.sin(this.time * 9));
    } else if (state.isVulnerable) {
      edge = Color3.Black();
    }
    Color3.LerpToRef(this.edge, edge, damp(22, dt), this.edge);
    edgeMaterial.emissiveColor.copyFrom(this.edge);
  }

  private getEnergyLevel({ mode, phase, stateProgress, isVulnerable }: BossVisualState): number {
    switch (mode) {
      case "dormant":
        return 0.28;
      case "awakening":
        return 0.28 + 0.5 * Math.min(1, stateProgress * 2);
      case "transition":
        return 0.7 + 0.9 * Math.min(1, stateProgress * 1.8);
      case "dying":
        // La energía se escapa a tirones hasta apagarse.
        return Math.max(0, 1 - stateProgress * 1.15) * (0.65 + 0.35 * Math.sin(this.time * 23));
      case "defeated":
        return 0;
      default:
        return (phase === 2 ? 1.15 : 0.95) * (isVulnerable ? 0.6 : 1);
    }
  }

  /** Halo de lo que va a golpear y estela del arma al hacerlo. */
  private updateBlade(dt: number, { attack, strike, phase, shadowLevel }: BossVisualState): void {
    if (shadowLevel > 0) {
      this.trail.source = this.blade;
      this.glow.source = this.blade;
      this.trail.update(dt, CORRUPTION[phase].scale(shadowLevel));
      this.glow.update(dt, CORRUPTION[phase], shadowLevel);
      return;
    }
    if (!attack || !strike || attack.phase === "recovery") {
      this.trail.update(dt, null);
      this.glow.update(dt, null, 0);
      return;
    }
    const color = strike.attack.isParryable ? PARRYABLE : UNPARRYABLE;
    const isStomp = strike.impact === "stomp" || strike.impact === "quake";
    const source = usesLeg(strike) ? this.foot : this.blade;
    const isSwinging = attack.phase === "active" || attack.phaseProgress > 0.88;
    if (attack.justStarted) this.trail.source = source;
    this.trail.update(dt, isSwinging && !isStomp ? color.scale(0.85) : null);
    this.glow.source = source;
    this.glow.update(dt, color, getGlowCharge(attack));
  }

  /** Los ataques especiales dibujan en rojo la zona que van a alcanzar. */
  private updateSigns({ attack, strike, position, facing }: BossVisualState): void {
    const special = attack?.phase === "windup" && strike?.attack.isParryable === false ? strike : null;
    const area = special?.attack.area;
    this.lane.setEnabled(area?.shape === "lane");
    this.circle.setEnabled(area?.shape === "wave");
    if (!attack || !special || !area) return;
    const { phaseProgress } = attack;
    const mesh = area.shape === "lane" ? this.lane : this.circle;
    const flash = 0.75 + 0.25 * Math.sin(this.time * (8 + phaseProgress * 26));
    getLight(mesh).emissiveColor = UNPARRYABLE.scale(Math.min(1, phaseProgress * 2.4) * flash * 0.85);
    mesh.position.set(position.x, position.y + MARK_HEIGHT, position.z);
    if (area.shape === "lane") {
      mesh.rotation.y = facing;
      mesh.scaling.set(area.halfWidth, 1, (special.advance?.distance ?? 0) + special.attack.range);
    } else if (area.shape === "wave") {
      mesh.position.x += Math.sin(facing) * area.forward;
      mesh.position.z += Math.cos(facing) * area.forward;
      const radius = special.attack.range * Math.min(1, 0.25 + phaseProgress * 1.1);
      mesh.scaling.set(radius, 1, radius);
    }
  }

  private updateWave(dt: number, { attack, strike, position, facing }: BossVisualState): void {
    const area = strike?.attack.area;
    if (strike && attack?.phase === "active" && area?.shape === "wave") {
      const radius = Math.max(0.3, strike.attack.range * attack.phaseProgress);
      this.wave.position.set(
        position.x + Math.sin(facing) * area.forward,
        position.y + MARK_HEIGHT,
        position.z + Math.cos(facing) * area.forward,
      );
      // La de un barrido va a ras de suelo; la de un cataclismo, no.
      const height = this.definition.isMassive ? (strike.attack.isParryable ? 0.8 : 1.7) : 0.4;
      this.wave.scaling.set(radius, height, radius);
      getLight(this.wave).emissiveColor.copyFrom(strike.attack.isParryable ? PARRYABLE : UNPARRYABLE);
      this.wave.visibility = 1;
      this.wave.setEnabled(true);
      this.waveFade = WAVE_FADE_SECONDS;
    } else if (this.waveFade > 0) {
      this.waveFade -= dt;
      this.wave.visibility = Math.max(0, this.waveFade / WAVE_FADE_SECONDS);
      if (this.waveFade <= 0) this.wave.setEnabled(false);
    }
  }

  private updateCracks(dt: number): void {
    if (this.cracksTime <= 0) return;
    this.cracksTime -= dt;
    const strength = Math.min(1, this.cracksTime / 2) * (0.75 + 0.25 * Math.sin(this.time * 6));
    getLight(this.cracks).emissiveColor = CORRUPTION[2].scale(Math.max(0, strength));
    if (this.cracksTime <= 0) this.cracks.setEnabled(false);
  }

  /** La grieta crece tras su frente, que levanta astillas de luz y polvo, y luego se cierra poco a poco. */
  private updateRift(dt: number, { attack, strike, phase, position, facing }: BossVisualState): void {
    const { rift, crest } = this;
    const area = strike?.attack.area;
    const isRunning = attack?.phase === "active" && area?.shape === "rift";
    crest.setEnabled(isRunning);
    if (strike && isRunning) {
      const front = area.from + (strike.attack.range - area.from) * attack.phaseProgress;
      const sin = Math.sin(facing);
      const cos = Math.cos(facing);
      rift.position.set(position.x + sin * area.from, position.y + MARK_HEIGHT, position.z + cos * area.from);
      rift.rotation.y = facing;
      rift.scaling.z = Math.max(0.1, front - area.from);
      crest.position.set(position.x + sin * front, position.y, position.z + cos * front);
      crest.rotation.y = facing;
      crest.scaling.set(area.halfWidth, 1.7 + 0.25 * Math.sin(this.time * 40), 1.1);
      const color = strike.attack.isParryable ? PARRYABLE : UNPARRYABLE;
      getLight(rift).emissiveColor.copyFrom(color);
      getLight(crest).emissiveColor.copyFrom(color);
      rift.setEnabled(true);
      this.riftTime = RIFT_SECONDS;
      if (front - this.riftDust < RIFT_DUST_GAP) return;
      this.riftDust = front;
      this.puff(crest.position, 0.6, 14);
    } else if (this.riftTime > 0) {
      this.riftTime -= dt;
      getLight(rift).emissiveColor = CORRUPTION[phase].scale(Math.max(0, this.riftTime / RIFT_SECONDS));
      if (this.riftTime <= 0) rift.setEnabled(false);
    }
  }

  private updateParticles({ mode, phase, attack, strike, stateProgress, shadowLevel, position }: BossVisualState): void {
    const { height, radius } = this.definition;
    const torso = this.rig.bones.torso.getAbsolutePosition();
    (this.aura.emitter as Vector3).copyFrom(torso);
    setTint(this.aura, CORRUPTION[phase]);
    let rate = 0;
    if (shadowLevel > 0) rate = 420;
    else if (mode === "fighting" || mode === "triumph") rate = phase === 2 ? 75 : 14;
    else if (mode === "awakening") rate = 30;
    else if (mode === "transition") rate = 40 + 180 * Math.min(1, stateProgress * 1.7);
    else if (mode === "dying") rate = stateProgress > 1 ? 220 : 110 * (1 - stateProgress);
    else if (mode === "dormant") rate = 5;
    this.aura.emitRate = rate;

    const isCharging = attack?.phase === "windup" && strike?.attack.isParryable === false;
    this.charge.emitRate = isCharging ? 60 + 160 * attack.phaseProgress : 0;
    (this.charge.emitter as Vector3).set(position.x, position.y + 0.1, position.z);
    if (isCharging) {
      setTint(this.charge, UNPARRYABLE);
      this.charge.createCylinderEmitter(radius * 2.2, height * 0.08, 0.4, 0);
    }
  }

  private createParticles(
    suffix: string,
    scene: Scene,
    texture: ParticleSystem["particleTexture"],
    options: { capacity: number; size: [number, number]; life: [number, number]; power: [number, number]; gravity: number },
  ): ParticleSystem {
    const { id, height } = this.definition;
    const scale = height > 3 ? 1.9 : 1;
    const system = new ParticleSystem(`${id}${suffix}`, options.capacity, scene);
    system.particleTexture = texture;
    system.emitter = new Vector3();
    system.createSphereEmitter(height * 0.17);
    system.blendMode = ParticleSystem.BLENDMODE_ADD;
    system.minSize = options.size[0] * scale;
    system.maxSize = options.size[1] * scale;
    [system.minLifeTime, system.maxLifeTime] = options.life;
    [system.minEmitPower, system.maxEmitPower] = options.power;
    system.gravity = new Vector3(0, options.gravity * scale, 0);
    system.updateSpeed = 1 / 60;
    system.emitRate = 0;
    system.start();
    return system;
  }
}

/** Golpea con la pierna: es ella, y no el arma, la que se enciende. */
function usesLeg({ isKick }: BossStrike): boolean {
  return isKick === true;
}

function getLight(mesh: Mesh): StandardMaterial {
  return mesh.material as StandardMaterial;
}

function setTint(system: ParticleSystem, { r, g, b }: Color3): void {
  system.color1.set(r, g, b, 0.9);
  system.color2.set(r * 0.6 + 0.4, g * 0.6 + 0.4, b * 0.6 + 0.4, 0.8);
  system.colorDead.set(r * 0.3, g * 0.3, b * 0.3, 0);
}
