import { Color3, Color4, Constants, type Mesh, MeshBuilder, ParticleSystem, type Scene, type Texture, TransformNode, Vector3 } from "@babylonjs/core";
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
import { EnergyCurrent } from "./EnergyCurrent";
import type { PlayerModel } from "./PlayerModel";
import { getRootLine, getSpine, WEAPON_ENERGY } from "./WeaponModels";

/** La energía de la isla, la misma de las hogueras y de la interfaz. */
const ENERGY = new Color3(0.42, 1, 0.88);
const TRAILS: Record<WeaponType, Color3> = {
  greatsword: new Color3(0.5, 0.52, 0.58),
  rapier: new Color3(0.3, 0.09, 0.62),
  wand: new Color3(0.14, 0.3, 0.75),
};
/** Violeta muy oscuro: nada que ver con el magenta de los jefes. */
const AURA = new Color3(0.22, 0.03, 0.5);
const AURA_FLASH = new Color3(0.4, 0.13, 0.86);
/** Polvo que levanta la espada pesada. */
const DUST = new Color3(0.4, 0.36, 0.3);
const GEM_DEPTH = new Color3(0.05, 0.22, 0.8);
const GEM_LIGHT = new Color3(0.72, 0.93, 1);
const HEAL_RADIUS = 0.55;
const WAVE_SECONDS = 0.4;
const CRACKS_SECONDS = 2;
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
  private readonly halo: Mesh;
  private readonly aura: EnergyCurrent;
  private readonly sap: EnergyCurrent;
  /** Motas oscuras de la katana y gotas de luz de la curación. */
  private readonly motes: ParticleSystem;
  private readonly drops: ParticleSystem;
  private readonly glow = new Color3();
  private readonly slamColor = new Color3();
  private slamPower = 1;
  private hasStruck = false;
  private auraPower = 0;
  private sapPower = 0;
  private healGlow = 0;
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
    // El círculo se pinta sobre el suelo: sumando luz, el azul se volvería verde en la hierba.
    if (this.circle.material) this.circle.material.alphaMode = Constants.ALPHA_COMBINE;
    this.spike.parent = rig.bones.weapon;
    this.shield.parent = rig.root;
    this.shield.rotation.x = Math.PI / 2;
    this.circle.parent = rig.root;
    this.circle.position.y = MARK_HEIGHT;

    const { height } = rig.proportions;
    const toMeters = (path: typeof getSpine) => (t: number): readonly [number, number, number] => {
      const [x, y, z] = path(t);
      return [x * height, y * height, z * height];
    };
    this.aura = new EnergyCurrent("katanaAura", scene, rig.bones.weapon, { path: toMeters(getSpine), height: 0.19, isDark: true });
    this.sap = new EnergyCurrent("staffSap", scene, rig.bones.weapon, { path: toMeters(getRootLine), height: 0.14, isDark: false });
    const dot = createRadialTexture("playerDotTexture", scene, DOT_STOPS);
    this.halo = MeshBuilder.CreatePlane("staffHalo", { size: 1 }, scene);
    this.halo.billboardMode = TransformNode.BILLBOARDMODE_ALL;
    this.halo.isPickable = false;
    const haloMaterial = createLightMaterial("staffHaloMat", scene);
    haloMaterial.opacityTexture = dot;
    this.halo.material = haloMaterial;
    this.motes = this.createMotes("katanaMotes", dot, AURA, AURA_FLASH, () => {
      const [x, y, z] = toMeters(getSpine)(Math.random());
      return Vector3.TransformCoordinates(new Vector3(x, y, z), rig.bones.weapon.getWorldMatrix());
    });
    this.motes.blendMode = ParticleSystem.BLENDMODE_STANDARD;
    this.drops = this.createMotes("healDrops", dot, SPELLS.heal.light, new Color3(0.75, 0.92, 1), () => {
      const angle = Math.random() * Math.PI * 2;
      const local = new Vector3(Math.cos(angle) * HEAL_RADIUS, Math.random() * height * 0.7, Math.sin(angle) * HEAL_RADIUS);
      return Vector3.TransformCoordinates(local, rig.root.getWorldMatrix());
    });

    this.charge = new ParticleSystem("playerCharge", 140, scene);
    this.charge.particleTexture = dot;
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
    const currents = [this.aura.mesh, this.sap.mesh, this.halo];
    await Promise.all([this.trail.prepare(), ...[...this.marks, ...currents].map((mark) => mark.material?.forceCompilationAsync(mark))]);
  }

  public setWeapon(weapon: WeaponType): void {
    this.weapon = weapon;
    this.trail.source = { node: this.rig.bones.weapon, ...this.model.weapons[weapon].blade };
    this.trail.isDark = weapon === "rapier";
    this.trail.clear();
    this.drawTime = 0;
    this.glow.copyFrom(WEAPON_ENERGY[weapon]);
    this.glow.scaleToRef(0.55, this.model.weapons[weapon].energy.emissiveColor);
  }

  public getWeaponTip(): Vector3 {
    return this.getWeaponPoint(this.model.weapons[this.weapon].blade.to);
  }

  /** Luz que envuelve al jugador mientras se cura, de 0 a 1. */
  public get healing(): number {
    return this.healGlow;
  }

  /** Un parry logrado aviva el escudo del bastón. */
  public playParry(): void {
    if (this.weapon === "wand") this.shieldTime = 0;
  }

  public update(dt: number, combat: PlayerCombat, isDead: boolean, isAlert: boolean): void {
    this.time += dt;
    const { attack } = combat;
    const spell = attack.current?.spell;
    const isUltimate = attack.current?.kind === "ultimate";
    const color = isUltimate ? WEAPON_ENERGY[this.weapon] : spell ? SPELLS[spell].light : TRAILS[this.weapon];
    this.updateWeapon(dt, combat, color);
    this.trail.update(dt, isDead ? null : this.getTrailColor(attack, color));
    this.updateCharge(attack, color);
    this.updateSpike(dt, attack, isUltimate);
    this.updateCircle(dt, attack, color);
    this.updateShield(dt, combat);
    this.updateAura(dt, attack, isUltimate, isAlert && !isDead);
    this.updateStaff(dt, attack, color);
    this.strikeGround(attack);
    this.updateSlam(dt);
  }

  public hide(): void {
    this.trail.clear();
    this.charge.emitRate = 0;
    this.motes.emitRate = 0;
    this.drops.emitRate = 0;
    this.auraPower = 0;
    this.sapPower = 0;
    this.healGlow = 0;
    this.halo.setEnabled(false);
    this.aura.hide();
    this.sap.hide();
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

  /** Punto del arma a `distance` metros de la mano. */
  private getWeaponPoint(distance: number): Vector3 {
    const { weapon } = this.rig.bones;
    weapon.computeWorldMatrix(true);
    return Vector3.TransformCoordinates(new Vector3(0, 0, distance), weapon.getWorldMatrix());
  }

  /** El arma aparece al empuñarla y su energía crece con la carga de la definitiva. */
  private updateWeapon(dt: number, { ultimate, attack }: PlayerCombat, color: Color3): void {
    this.drawTime += dt;
    const growth = Math.min(1, this.drawTime / 0.16);
    this.rig.bones.weapon.scaling.setAll(0.25 + 0.75 * growth * (2 - growth));

    const isCasting = attack.current !== null && attack.phase !== "recovery" && (attack.current.spell || attack.current.kind === "ultimate");
    const wanted = isCasting ? 1.15 : ultimate.isReady ? 0.85 + 0.2 * Math.sin(this.time * 5) : 0.55 + 0.2 * ultimate.chargeRatio;
    this.power += (wanted - this.power) * damp(10, dt);
    Color3.LerpToRef(this.glow, isCasting ? color : WEAPON_ENERGY[this.weapon], damp(12, dt), this.glow);
    const flash = Math.max(0, 1 - this.drawTime / 0.3);
    this.glow.scaleToRef(this.power + flash, this.model.weapons[this.weapon].energy.emissiveColor);
    ENERGY.scaleToRef(0.55 + 0.25 * Math.sin(this.time * 1.7) + 0.4 * ultimate.chargeRatio, this.model.energy.emissiveColor);
  }

  private getTrailColor(attack: AttackRunner, color: Color3): Color3 | null {
    const { current, phase, phaseProgress } = attack;
    if (!current || current.usesPotion) return null;
    if (phase === "active") return color;
    // El bastón dibuja el gesto entero; las hojas, solo el arranque del golpe.
    if (phase === "windup") return phaseProgress > (current.spell ? 0.25 : 0.88) ? color : null;
    return phaseProgress < 0.12 ? color : null;
  }

  private updateCharge({ current, phase, phaseProgress }: AttackRunner, color: Color3): void {
    const isCharging = current !== null && phase === "windup" && (current.kind === "ultimate" || current.spell !== undefined);
    this.charge.emitRate = isCharging ? 60 + 160 * phaseProgress : 0;
    if (!isCharging) return;
    (this.charge.emitter as Vector3).copyFrom(this.getWeaponTip());
    this.charge.color1 = new Color4(color.r, color.g, color.b, 0.9);
    // El fuego también nace de la piedra: entre las brasas saltan chispas azules.
    const { r, g, b } = current.spell === "fire" ? WEAPON_ENERGY.wand : Color3.White();
    this.charge.color2 = new Color4(r, g, b, 0.8);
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
    this.fade(this.spike, WEAPON_ENERGY.rapier, (1 - t) * 0.6);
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
    this.fade(this.circle, this.circle.metadata ?? WEAPON_ENERGY.wand, 1);
    if (this.circle.material) this.circle.material.alpha = this.circleAlpha;
  }

  /** Disco de energía mientras dura la ventana del parry del bastón. */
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

  /**
   * Aura de la katana: unas motas al explorar; en combate, una corriente que recorre parte del lomo,
   * con algún destello; con la definitiva, arde la hoja entera.
   */
  private updateAura(dt: number, attack: AttackRunner, isUltimate: boolean, isAlert: boolean): void {
    const isHeld = this.weapon === "rapier";
    const isBurning = isUltimate && attack.phase !== "recovery";
    const wanted = !isHeld ? 0 : isBurning ? 1.25 : isAlert ? 0.8 : 0;
    this.auraPower += (wanted - this.auraPower) * damp(isHeld ? 6 : 30, dt);
    this.motes.emitRate = !isHeld ? 0 : isBurning ? 70 : isAlert ? 15 : 5;
    const flash = Math.max(0, Math.sin(this.time * 2.3) * Math.sin(this.time * 5.9) - 0.55) * 2.2;
    const color = Color3.Lerp(AURA, AURA_FLASH, isBurning ? 0.55 : Math.min(1, flash));
    const center = isBurning ? 0.5 : ((this.time * 0.75) % 1.7) - 0.35;
    this.aura.update(dt, color, center, isBurning ? 1 : 0.34, this.auraPower);
  }

  /** La energía sube de la mano a la piedra mientras prepara el hechizo; al curarse, lo envuelve. */
  private updateStaff(dt: number, attack: AttackRunner, color: Color3): void {
    const { current, phase, phaseProgress } = attack;
    const isHeld = this.weapon === "wand";
    const isCasting = isHeld && current !== null && phase !== "recovery" && (current.spell !== undefined || current.kind === "ultimate");
    this.sapPower += ((isCasting ? 1 : 0) - this.sapPower) * damp(isCasting ? 16 : 8, dt);
    const center = phase === "windup" ? -0.15 + 1.1 * phaseProgress : (this.time * 1.6) % 1.2;
    this.sap.update(dt, WEAPON_ENERGY.wand, center, 0.38, isHeld ? this.sapPower : 0);
    const { veins, gem, energy, blade } = this.model.weapons.wand;
    if (veins) WEAPON_ENERGY.wand.scaleToRef(0.16 + 0.75 * this.sapPower, veins.emissiveColor);
    if (gem) {
      // En reposo parece agua profunda; al preparar un hechizo se enciende desde dentro.
      const light = 0.16 * (1 + 0.3 * Math.sin(this.time * 1.4)) + this.sapPower * (0.85 + 0.15 * Math.sin(this.time * 23));
      Color3.LerpToRef(GEM_DEPTH, GEM_LIGHT, light, energy.emissiveColor);
      gem.shell.emissiveColor.set(0.02 + 0.08 * light, 0.05 + 0.3 * light, 0.22 + 0.75 * light);
      gem.heart.rotation.z += dt * (0.5 + 5 * this.sapPower);
    }
    this.halo.setEnabled(isHeld);
    this.halo.position.copyFrom(this.getWeaponPoint(blade.to - 0.13));
    this.halo.scaling.setAll(0.45 + 0.35 * this.sapPower);
    this.fade(this.halo, isCasting ? color : WEAPON_ENERGY.wand, 0.28 + 0.5 * this.sapPower);

    const isHealing = isCasting && current?.spell === "heal";
    this.healGlow += ((isHealing ? 1 : 0) - this.healGlow) * damp(isHealing ? 4 : 2.2, dt);
    this.drops.emitRate = isHealing ? 45 : 0;
  }

  /** La espada pesada parte el suelo; la tormenta del bastón estalla al soltarse. */
  private strikeGround({ current, phase }: AttackRunner): void {
    if (!current || phase !== "active") {
      this.hasStruck = false;
      return;
    }
    if (this.hasStruck) return;
    this.hasStruck = true;
    if (current.id === "greatsword_ultimate") this.slam(current.range, 1.3, WEAPON_ENERGY.greatsword, 1.55);
    else if (current.id === "greatsword_heavy") this.slam(1.7, 1.75, DUST, 0.5);
    else if (current.id === "wand_ultimate") this.slam(4.5, 0, WEAPON_ENERGY.wand, 0);
  }

  /** `power` es el tamaño de las grietas; 0 si el suelo no se rompe. */
  private slam(range: number, ahead: number, color: Color3, power: number): void {
    const { root } = this.rig;
    root.computeWorldMatrix(true);
    const center = Vector3.TransformCoordinates(new Vector3(0, MARK_HEIGHT, ahead), root.getWorldMatrix());
    this.wave.position.copyFrom(center);
    this.cracks.position.copyFrom(center);
    this.wave.metadata = range;
    this.slamColor.copyFrom(color);
    this.slamPower = power;
    this.waveTime = 0;
    this.cracksTime = power > 0 ? 0 : CRACKS_SECONDS;
  }

  private updateSlam(dt: number): void {
    this.waveTime += dt;
    this.cracksTime += dt;
    const wave = this.waveTime / WAVE_SECONDS;
    this.wave.setEnabled(wave < 1);
    if (wave < 1) {
      const radius = Number(this.wave.metadata) * (0.15 + 0.95 * (1 - (1 - wave) ** 2));
      this.wave.scaling.set(radius, 1.4 * (1 - wave), radius);
      this.fade(this.wave, this.slamColor, (1 - wave) ** 1.2);
    }
    const cracks = this.cracksTime / CRACKS_SECONDS;
    this.cracks.setEnabled(cracks < 1);
    if (cracks < 1) {
      const size = 3.6 * this.slamPower;
      this.cracks.scaling.set(size, 1, size);
      this.fade(this.cracks, this.slamColor, (1 - cracks) ** 2 * 0.9);
    }
  }

  private createMotes(name: string, texture: Texture, from: Color3, to: Color3, getStart: () => Vector3): ParticleSystem {
    const system = new ParticleSystem(name, 90, this.rig.root.getScene());
    system.particleTexture = texture;
    system.emitter = Vector3.Zero();
    system.blendMode = ParticleSystem.BLENDMODE_ADD;
    system.color1 = new Color4(from.r, from.g, from.b, 0.85);
    system.color2 = new Color4(to.r, to.g, to.b, 0.85);
    system.colorDead = new Color4(from.r, from.g, from.b, 0);
    system.minSize = 0.018;
    system.maxSize = 0.05;
    system.minLifeTime = 0.4;
    system.maxLifeTime = 0.95;
    system.direction1 = new Vector3(-0.15, 0.2, -0.15);
    system.direction2 = new Vector3(0.15, 0.6, 0.15);
    system.minEmitPower = 0.4;
    system.maxEmitPower = 1;
    system.gravity = new Vector3(0, 0.5, 0);
    system.emitRate = 0;
    system.startPositionFunction = (_matrix, position) => {
      position.copyFrom(getStart());
    };
    system.start();
    return system;
  }

  private fade({ material }: Mesh, color: Color3, alpha: number): void {
    if (!material || !("emissiveColor" in material)) return;
    color.scaleToRef(alpha, material.emissiveColor as Color3);
  }
}
