import { Color3, Color4, Mesh, MeshBuilder, ParticleSystem, type Scene, type StandardMaterial, Vector3 } from "@babylonjs/core";
import { PARRYABLE, UNPARRYABLE } from "@/characters/CombatLight";
import { createRings, MARK_HEIGHT } from "@/characters/GroundMarks";
import { createLightMaterial } from "@/characters/Materials";
import { getGlowCharge, WeaponGlow } from "@/characters/WeaponGlow";
import { WeaponTrail } from "@/characters/WeaponTrail";
import { createRadialTexture, DOT_STOPS } from "@/systems/RadialTexture";
import type { Enemy, EnemySignal } from "./Enemy";

/** Lo que se ve de una mano o un arma que ataca. */
interface StrikeLight {
  trail: WeaponTrail;
  glow: WeaponGlow;
  owner: Enemy | null;
}

/** Zona señalada en el suelo y la onda que la recorre al golpear. */
interface AreaMark {
  circle: Mesh;
  wave: Mesh;
  owner: Enemy | null;
  radius: number;
  /** Segundos desde el golpe, o null mientras lo prepara. */
  released: number | null;
}

const WAVE_SECONDS = 0.38;
/** Pueden atacar dos a la vez, y algunos con las dos manos; el resto son estelas que se apagan. */
const TRAILS = 6;
const MARKS = 3;
const CHARGES = 3;

/** Halos, estelas, marcas de peligro y polvo de los enemigos comunes; se reparten entre los que atacan. */
export class EnemyEffects {
  private readonly trails: StrikeLight[];
  private readonly marks: AreaMark[];
  /** Luz que se junta en el báculo antes de lanzar un orbe. */
  private readonly charges: Mesh[];
  private readonly dust: ParticleSystem;
  private time = 0;

  constructor(scene: Scene) {
    const dot = createRadialTexture("enemyDotTexture", scene, DOT_STOPS);
    this.trails = Array.from({ length: TRAILS }, (_, i) => ({
      trail: new WeaponTrail(`enemyTrail${i}`, scene),
      glow: new WeaponGlow(`enemyGlow${i}`, scene, dot),
      owner: null,
    }));
    this.marks = Array.from({ length: MARKS }, (_, i) => {
      const circle = createRings(`enemyCircle${i}`, scene, [[0, 0, 0.08], [0.86, 0, 0.18], [0.97, 0, 0.95], [1, 0, 0]]);
      const wave = createRings(`enemyWave${i}`, scene, [[0.7, 0, 0], [0.95, 0, 0.7], [1, 0.02, 1], [1.02, 0.7, 0]]);
      for (const mesh of [circle, wave]) mesh.material = createLightMaterial(`${mesh.name}Mat`, scene);
      return { circle, wave, owner: null, radius: 1, released: null };
    });

    const chargeMaterial = createLightMaterial("enemyChargeMat", scene);
    chargeMaterial.opacityTexture = dot;
    chargeMaterial.emissiveColor.copyFrom(PARRYABLE);
    this.charges = Array.from({ length: CHARGES }, (_, i) => {
      const mesh = MeshBuilder.CreatePlane(`enemyCharge${i}`, { size: 1 }, scene);
      mesh.billboardMode = Mesh.BILLBOARDMODE_ALL;
      mesh.material = chargeMaterial;
      mesh.isPickable = false;
      mesh.setEnabled(false);
      return mesh;
    });

    this.dust = new ParticleSystem("enemyDust", 260, scene);
    this.dust.particleTexture = dot;
    this.dust.emitter = Vector3.Zero();
    this.dust.blendMode = ParticleSystem.BLENDMODE_STANDARD;
    this.dust.color1 = new Color4(0.78, 0.72, 0.62, 0.42);
    this.dust.color2 = new Color4(0.6, 0.56, 0.5, 0.32);
    this.dust.colorDead = new Color4(0.66, 0.62, 0.56, 0);
    this.dust.minSize = 0.25;
    this.dust.maxSize = 0.75;
    this.dust.minLifeTime = 0.4;
    this.dust.maxLifeTime = 1.1;
    this.dust.minEmitPower = 0.7;
    this.dust.maxEmitPower = 2.4;
    this.dust.gravity = new Vector3(0, -0.5, 0);
    this.dust.manualEmitCount = 0;
    this.dust.start();
  }

  /** Compila los shaders por adelantado: el primer aviso tiene que verse. */
  public async prepare(): Promise<void> {
    const meshes = this.marks.flatMap(({ circle, wave }) => [circle, wave]);
    for (const mesh of meshes) {
      mesh.scaling.set(2, 1, 2);
      mesh.computeWorldMatrix(true);
    }
    await Promise.all([
      this.trails[0].trail.prepare(),
      this.trails[0].glow.prepare(),
      this.charges[0].material?.forceCompilationAsync(this.charges[0]),
      ...meshes.map((mesh) => mesh.material?.forceCompilationAsync(mesh)),
    ]);
  }

  public update(dt: number, enemies: readonly Enemy[]): void {
    this.time += dt;
    for (const enemy of enemies) if (enemy.isAttacking) this.follow(enemy);
    this.updateTrails(dt);
    this.updateCharges(enemies);
    for (const mark of this.marks) this.updateMark(dt, mark);
  }

  public onSignal(signal: EnemySignal, position: Vector3, power: number): void {
    if (signal === "impact") this.puff(position, 0.4 + power * 1.8, 14 + power * 90);
    else if (signal === "footstep" && power > 0.3) this.puff(position, 0.35, 5);
    else if (signal === "collapse") this.puff(position, 0.5 + power, 16 + power * 40);
  }

  public clear(): void {
    for (const slot of this.trails) {
      slot.trail.clear();
      slot.glow.clear();
      slot.owner = null;
    }
    for (const mark of this.marks) this.release(mark);
    for (const charge of this.charges) charge.setEnabled(false);
  }

  private updateCharges(enemies: readonly Enemy[]): void {
    const casters = enemies.filter(({ attack }) => attack.current?.orbSpeed && attack.phase === "windup");
    this.charges.forEach((charge, i) => {
      const caster = casters[i];
      charge.setEnabled(caster !== undefined);
      if (!caster) return;
      charge.position.copyFrom(caster.weaponTip);
      charge.scaling.setAll(0.2 + 0.8 * caster.attack.phaseProgress + 0.08 * Math.sin(this.time * 40));
    });
  }

  private follow(enemy: Enemy): void {
    const strike = enemy.strike;
    if (!strike) return;
    const { phase, justStarted } = enemy.attack;
    if (strike.mark && phase === "windup" && !this.marks.some(({ owner }) => owner === enemy)) {
      const free = this.marks.find(({ owner }) => !owner);
      if (free) {
        free.owner = enemy;
        free.released = null;
      }
    }
    if (!justStarted) return;
    // Las estelas cambian de dueño al empezar el golpe, cuando aún no dibujan nada.
    const sources = enemy.trailSources;
    const owned = this.trails.filter(({ owner }) => owner === enemy);
    const free = this.trails.filter(({ owner, trail }) => !owner && !trail.isVisible);
    [...owned, ...free].slice(0, sources.length).forEach((slot, i) => {
      slot.owner = enemy;
      slot.trail.source = sources[i];
      slot.glow.source = sources[i];
    });
    for (const slot of owned.slice(sources.length)) slot.owner = null;
  }

  private updateTrails(dt: number): void {
    for (const slot of this.trails) {
      const { owner, trail, glow } = slot;
      let color: Color3 | null = null;
      let isSwinging = false;
      let charge = 0;
      if (owner) {
        const { attack, strike } = owner;
        const { current, phase, phaseProgress } = attack;
        if (current && strike?.trail && phase !== "recovery") {
          color = current.isParryable ? PARRYABLE : UNPARRYABLE;
          isSwinging = phase === "active" || phaseProgress > 0.9;
          charge = getGlowCharge(attack);
        } else if (!owner.isAttacking) slot.owner = null;
      }
      trail.update(dt, isSwinging && color ? color.scale(0.8) : null);
      glow.update(dt, color, charge);
    }
  }

  private updateMark(dt: number, mark: AreaMark): void {
    const { owner, circle, wave } = mark;
    if (!owner) return;
    const { attack, strike } = owner;
    if (mark.released !== null) {
      mark.released += dt;
      const t = mark.released / WAVE_SECONDS;
      if (t >= 1) {
        this.release(mark);
        return;
      }
      const radius = mark.radius * (0.2 + 0.85 * (1 - (1 - t) ** 2));
      wave.scaling.set(radius, 1.2 * (1 - t), radius);
      setLight(wave, UNPARRYABLE.scale((1 - t) ** 1.2));
      return;
    }
    if (!attack.current || !strike?.mark) {
      // Lo han interrumpido, o ha muerto antes de golpear.
      this.release(mark);
      return;
    }
    const { forward, radius = attack.current.range } = strike.mark;
    const { position, facing } = owner;
    mark.radius = radius;
    for (const mesh of [circle, wave]) {
      mesh.position.set(position.x + Math.sin(facing) * forward, position.y + MARK_HEIGHT, position.z + Math.cos(facing) * forward);
    }
    const isReleased = attack.phase !== "windup";
    circle.setEnabled(!isReleased);
    wave.setEnabled(isReleased);
    if (isReleased) {
      mark.released = 0;
      return;
    }
    const { phaseProgress } = attack;
    const size = radius * Math.min(1, 0.3 + phaseProgress * 1.1);
    circle.scaling.set(size, 1, size);
    const flash = 0.75 + 0.25 * Math.sin(this.time * (8 + phaseProgress * 26));
    setLight(circle, UNPARRYABLE.scale(Math.min(1, phaseProgress * 2.4) * flash * 0.8));
  }

  private release(mark: AreaMark): void {
    mark.owner = null;
    mark.released = null;
    mark.circle.setEnabled(false);
    mark.wave.setEnabled(false);
  }

  /** Nube de polvo a ras de suelo. */
  private puff(position: Vector3, radius: number, count: number): void {
    (this.dust.emitter as Vector3).copyFrom(position);
    this.dust.createCylinderEmitter(radius, 0.12, 0.6, 0.2);
    this.dust.manualEmitCount = Math.round(count);
  }
}

function setLight(mesh: Mesh, color: Color3): void {
  (mesh.material as StandardMaterial).emissiveColor.copyFrom(color);
}
