import { Color3, Color4, type Mesh, MeshBuilder, ParticleSystem, type Scene, Vector3 } from "@babylonjs/core";
import { createCracks, createRings, MARK_HEIGHT } from "@/characters/GroundMarks";
import type { HumanoidRig } from "@/characters/HumanoidRig";
import { createLightMaterial } from "@/characters/Materials";
import { WeaponTrail } from "@/characters/WeaponTrail";
import type { AttackRunner } from "@/combat/AttackRunner";
import { damp } from "@/core/MathUtils";
import { SPELLS } from "@/magic/Spells";
import { createRadialTexture, DOT_STOPS } from "@/systems/RadialTexture";
import type { WeaponType } from "@/types";
import type { PlayerCombat } from "./PlayerCombat";
import type { PlayerModel } from "./PlayerModel";

/** La energía de la isla, la misma de las hogueras y de la interfaz. */
const ENERGY = new Color3(0.42, 1, 0.88);
const TRAILS: Record<WeaponType, Color3> = {
  greatsword: new Color3(0.55, 0.5, 0.42),
  rapier: new Color3(0.42, 0.62, 0.68),
  wand: new Color3(0.25, 0.35, 0.6),
};
const WAVE_SECONDS = 0.4;
const CRACKS_SECONDS = 1.6;
const THRUST_SECONDS = 0.09;
const SHIELD_SECONDS = 0.25;

/** Estelas, energía de las armas y efectos de las definitivas. Nunca tapan al enemigo. */
export class PlayerEffects {
  private readonly trail: WeaponTrail;
  private readonly wave: Mesh;
  private readonly cracks: Mesh;
  private readonly circle: Mesh;
  private readonly shield: Mesh;
  private readonly spike: Mesh;
  private readonly charge: ParticleSystem;
  private readonly glow = new Color3();
  private weapon: WeaponType = "greatsword";
  private time = 0;
  private drawTime = 1;
  private waveTime = WAVE_SECONDS;
  private cracksTime = CRACKS_SECONDS;
  private spikeTime = THRUST_SECONDS;
  private shieldTime = SHIELD_SECONDS;
  private circleAlpha = 0;
  private power = 0;

  constructor(
    scene: Scene,
    private readonly rig: HumanoidRig,
    private readonly model: PlayerModel,
  ) {
    this.trail = new WeaponTrail("playerTrail", scene);
    this.wave = createRings("playerWave", scene, [[0.6, 0, 0], [0.94, 0, 0.55], [1, 0.03, 0.9], [1.02, 0.6, 0]]);
    this.cracks = createCracks("playerCracks", scene, 37);
    this.circle = createRings("playerCircle", scene, [[0.5, 0, 0], [0.53, 0, 0.7], [0.56, 0, 0], [0.86, 0, 0.1], [0.93, 0, 0.8], [1, 0, 0]]);
    this.shield = createRings("playerShield", scene, [[0, 0, 0.05], [0.7, 0, 0.12], [0.94, 0, 0.8], [1, 0, 0]]);
    this.spike = MeshBuilder.CreateCylinder("playerSpike", { height: 1, diameterTop: 0, diameterBottom: 0.09, tessellation: 6 }, scene);
    this.spike.rotation.x = Math.PI / 2;
    this.spike.isPickable = false;
    this.spike.setEnabled(false);
    for (const mesh of this.marks) mesh.material = createLightMaterial(`${mesh.name}Mat`, scene);
    this.spike.parent = rig.bones.weapon;
    this.shield.parent = rig.root;
    this.shield.rotation.x = Math.PI / 2;
    this.circle.parent = rig.root;
    this.circle.position.y = MARK_HEIGHT;

    this.charge = new ParticleSystem("playerCharge", 140, scene);
    this.charge.particleTexture = createRadialTexture("playerDotTexture", scene, DOT_STOPS);
    this.charge.emitter = Vector3.Zero();
    this.charge.createSphereEmitter(0.75, 0.2);
    this.charge.blendMode = ParticleSystem.BLENDMODE_ADD;
    this.charge.minSize = 0.03;
    this.charge.maxSize = 0.085;
    this.charge.minLifeTime = 0.25;
    this.charge.maxLifeTime = 0.5;
    // Negativa: las motas acuden al arma en vez de salir de ella.
    this.charge.minEmitPower = -1.9;
    this.charge.maxEmitPower = -1.2;
    this.charge.emitRate = 0;
    this.charge.start();
  }

  /** Compila los shaders por adelantado: la primera definitiva tiene que verse entera. */
  public async prepare(): Promise<void> {
    for (const mark of this.marks) {
      mark.scaling.set(2, 1, 2);
      mark.computeWorldMatrix(true);
    }
    await Promise.all([this.trail.prepare(), ...this.marks.map((mark) => mark.material?.forceCompilationAsync(mark))]);
  }

  public setWeapon(weapon: WeaponType): void {
    this.weapon = weapon;
    this.trail.source = { node: this.rig.bones.weapon, ...this.model.weapons[weapon].blade };
    this.trail.clear();
    this.drawTime = 0;
  }

  public getWeaponTip(): Vector3 {
    const { weapon } = this.rig.bones;
    weapon.computeWorldMatrix(true);
    return Vector3.TransformCoordinates(new Vector3(0, 0, this.model.weapons[this.weapon].blade.to), weapon.getWorldMatrix());
  }

  /** Un parry logrado aviva el escudo de la varita. */
  public playParry(): void {
    if (this.weapon === "wand") this.shieldTime = 0;
  }

  public update(dt: number, combat: PlayerCombat, isDead: boolean): void {
    this.time += dt;
    const { attack } = combat;
    const spell = attack.current?.spell;
    const isUltimate = attack.current?.kind === "ultimate";
    const color = isUltimate ? ENERGY : spell ? SPELLS[spell].light : TRAILS[this.weapon];
    this.updateWeapon(dt, combat, color);
    this.trail.update(dt, isDead ? null : this.getTrailColor(attack, color));
    this.updateCharge(attack, color);
    this.updateSpike(dt, attack, isUltimate);
    this.updateCircle(dt, attack, color);
    this.updateShield(dt, combat);
    if (attack.newHits > 0 && attack.current?.id === "greatsword_ultimate") this.slam(attack.current.range);
    this.updateSlam(dt);
  }

  public hide(): void {
    this.trail.clear();
    this.charge.emitRate = 0;
    this.circleAlpha = 0;
    this.waveTime = WAVE_SECONDS;
    this.cracksTime = CRACKS_SECONDS;
    this.spikeTime = THRUST_SECONDS;
    this.shieldTime = SHIELD_SECONDS;
    for (const mark of this.marks) mark.setEnabled(false);
  }

  private get marks(): Mesh[] {
    return [this.wave, this.cracks, this.circle, this.shield, this.spike];
  }

  /** El arma aparece al empuñarla y su energía crece con la carga de la definitiva. */
  private updateWeapon(dt: number, { ultimate, attack }: PlayerCombat, color: Color3): void {
    this.drawTime += dt;
    const growth = Math.min(1, this.drawTime / 0.16);
    this.rig.bones.weapon.scaling.setAll(0.25 + 0.75 * growth * (2 - growth));

    const isCasting = attack.current !== null && attack.phase !== "recovery" && (attack.current.spell || attack.current.kind === "ultimate");
    const wanted = isCasting ? 1.15 : ultimate.isReady ? 0.85 + 0.2 * Math.sin(this.time * 5) : 0.55 + 0.2 * ultimate.chargeRatio;
    this.power += (wanted - this.power) * damp(10, dt);
    Color3.LerpToRef(this.glow, isCasting ? color : ENERGY, damp(12, dt), this.glow);
    const flash = Math.max(0, 1 - this.drawTime / 0.3);
    this.glow.scaleToRef(this.power + flash, this.model.weapons[this.weapon].energy.emissiveColor);
    ENERGY.scaleToRef(0.55 + 0.25 * Math.sin(this.time * 1.7) + 0.4 * ultimate.chargeRatio, this.model.energy.emissiveColor);
  }

  private getTrailColor(attack: AttackRunner, color: Color3): Color3 | null {
    const { current, phase, phaseProgress } = attack;
    if (!current || current.usesPotion) return null;
    if (phase === "active") return color;
    // La varita dibuja el gesto entero; las hojas, solo el arranque del golpe.
    if (phase === "windup") return phaseProgress > (current.spell ? 0.25 : 0.88) ? color : null;
    return phaseProgress < 0.12 ? color : null;
  }

  private updateCharge({ current, phase, phaseProgress }: AttackRunner, color: Color3): void {
    const isCharging = current !== null && phase === "windup" && (current.kind === "ultimate" || current.spell !== undefined);
    this.charge.emitRate = isCharging ? 60 + 160 * phaseProgress : 0;
    if (!isCharging) return;
    (this.charge.emitter as Vector3).copyFrom(this.getWeaponTip());
    this.charge.color1 = new Color4(color.r, color.g, color.b, 0.9);
    this.charge.color2 = new Color4(1, 1, 1, 0.7);
    this.charge.colorDead = new Color4(color.r, color.g, color.b, 0);
  }

  /** Destello en la punta de cada estocada. */
  private updateSpike(dt: number, attack: AttackRunner, isUltimate: boolean): void {
    if (attack.current?.isThrust && attack.newHits > 0) this.spikeTime = 0;
    this.spikeTime += dt;
    const t = this.spikeTime / THRUST_SECONDS;
    this.spike.setEnabled(t < 1);
    if (t >= 1) return;
    const { to } = this.model.weapons.rapier.blade;
    const length = (isUltimate ? 0.85 : 0.55) * (0.4 + 0.6 * t);
    this.spike.scaling.set(1 - t * 0.6, length, 1 - t * 0.6);
    this.spike.position.z = to - 0.25 + length / 2;
    this.fade(this.spike, isUltimate ? ENERGY : TRAILS.rapier, (1 - t) * 0.8);
  }

  /** Círculo rúnico bajo los pies al curarse y durante la tormenta. */
  private updateCircle(dt: number, attack: AttackRunner, color: Color3): void {
    const isDrawn = this.weapon === "wand" && attack.current !== null && attack.phase !== "recovery"
      && (attack.current.kind === "ultimate" || attack.current.spell === "heal");
    this.circleAlpha += ((isDrawn ? 0.75 : 0) - this.circleAlpha) * damp(isDrawn ? 7 : 5, dt);
    this.circle.setEnabled(this.circleAlpha > 0.02);
    if (this.circleAlpha <= 0.02) return;
    this.circle.rotation.y += dt * 1.6;
    this.circle.scaling.setAll(0.95 + 0.35 * this.circleAlpha);
    if (isDrawn) (this.circle.metadata ??= new Color3()).copyFrom(color);
    this.fade(this.circle, this.circle.metadata ?? ENERGY, this.circleAlpha);
  }

  /** Disco de energía mientras dura la ventana del parry de la varita. */
  private updateShield(dt: number, { parry }: PlayerCombat): void {
    this.shieldTime += dt;
    const burst = Math.max(0, 1 - this.shieldTime / SHIELD_SECONDS);
    const guard = this.weapon === "wand" && parry.isWindowOpen ? 0.55 : 0;
    const strength = Math.max(guard, burst);
    this.shield.setEnabled(strength > 0.02);
    if (strength <= 0.02) return;
    const { height } = this.rig.proportions;
    this.shield.position.set(0, height * 0.66, height * (0.36 + 0.1 * (1 - burst)));
    this.shield.scaling.setAll(0.48 + (burst > 0 ? (1 - burst) * 0.7 : 0));
    this.fade(this.shield, SPELLS.projectile.light, strength);
  }

  private slam(range: number): void {
    const { root } = this.rig;
    root.computeWorldMatrix(true);
    const center = Vector3.TransformCoordinates(new Vector3(0, MARK_HEIGHT, 1.3), root.getWorldMatrix());
    this.wave.position.copyFrom(center);
    this.cracks.position.copyFrom(center);
    this.wave.metadata = range;
    this.waveTime = 0;
    this.cracksTime = 0;
  }

  private updateSlam(dt: number): void {
    this.waveTime += dt;
    this.cracksTime += dt;
    const wave = this.waveTime / WAVE_SECONDS;
    this.wave.setEnabled(wave < 1);
    if (wave < 1) {
      const radius = Number(this.wave.metadata) * (0.15 + 0.95 * (1 - (1 - wave) ** 2));
      this.wave.scaling.set(radius, 1.4 * (1 - wave), radius);
      this.fade(this.wave, ENERGY, (1 - wave) ** 1.2);
    }
    const cracks = this.cracksTime / CRACKS_SECONDS;
    this.cracks.setEnabled(cracks < 1);
    if (cracks < 1) {
      this.cracks.scaling.set(3.6, 1, 3.6);
      this.fade(this.cracks, ENERGY, (1 - cracks) ** 2 * 0.9);
    }
  }

  private fade({ material }: Mesh, color: Color3, alpha: number): void {
    if (!material || !("emissiveColor" in material)) return;
    color.scaleToRef(alpha, material.emissiveColor as Color3);
  }
}
