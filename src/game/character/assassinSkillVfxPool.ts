import * as THREE from 'three';
import { getAssassinSkillGlbVfxConfig } from '../assassinSkillConfig.js';
import type { QualityLevel } from '../settings';
import {
  createAssassinSkillVfxGlbGroup,
  hasAssassinSkillVfxParts,
  preloadOptionalAssSkillVfxModel,
} from './glbModels';

interface AssassinSkillVfxSlot {
  root: THREE.Group;
  glbPivot: THREE.Group | null;
  glbMats: THREE.MeshStandardMaterial[];
  glbBuilt: boolean;
  auraRingMesh: THREE.Mesh;
  auraRingMat: THREE.MeshBasicMaterial;
  fallbackGroup: THREE.Group;
  fallbackMats: THREE.MeshBasicMaterial[];
}

interface ActiveAssassinSkillVfx extends AssassinSkillVfxSlot {
  age: number;
  maxAge: number;
  startScale: number;
  endScale: number;
  baseOpacity: number;
  spinY: number;
  spinZ: number;
  surgeSpeed: number;
  dir: THREE.Vector3;
}

const MAX_POOL_SLOTS = 10;
const MAX_ACTIVE_SLOTS = 6;
const _tmpSpawnPos = new THREE.Vector3();
const _tmpForward = new THREE.Vector3();
const _tmpRight = new THREE.Vector3();
const _tmpTint = new THREE.Color();

/**
 * Object-Pooled 3D Assassin Skill VFX Manager (skillass-v2.glb)
 * - Cache & Clone once per pooled slot (zero runtime GLB parses or memory leaks)
 * - Upright Y-up / +Z-forward 3D wolf alignment with NormalBlending + depthWrite so sculpted wolf contours read cleanly
 * - Forward predatory lunge surge + flanking alpha pack echoes + additive crimson shock aura ring
 * - Procedural crimson-black dimensional claw fallback when GLB is still streaming
 * - Low / Medium / High quality scaling support
 */
export class AssassinSkillVfxPool {
  private readonly scene: THREE.Scene;
  private readonly pool: AssassinSkillVfxSlot[] = [];
  private readonly active: ActiveAssassinSkillVfx[] = [];
  private readonly fallbackOuterRingGeo: THREE.BufferGeometry;
  private readonly fallbackSlashArcGeo: THREE.BufferGeometry;
  private readonly fallbackCoreDiscGeo: THREE.BufferGeometry;
  private readonly auraRingGeo: THREE.BufferGeometry;
  private preloadingTriggered = false;

  constructor(scene: THREE.Scene) {
    this.scene = scene;
    this.fallbackOuterRingGeo = new THREE.TorusGeometry(0.42, 0.032, 6, 28);
    this.fallbackOuterRingGeo.rotateX(Math.PI * 0.5);

    this.fallbackSlashArcGeo = new THREE.RingGeometry(0.24, 0.48, 24, 1, -Math.PI * 0.42, Math.PI * 0.84);
    this.fallbackSlashArcGeo.rotateX(-Math.PI * 0.5);

    this.fallbackCoreDiscGeo = new THREE.RingGeometry(0.08, 0.22, 20);
    this.fallbackCoreDiscGeo.rotateX(-Math.PI * 0.5);

    this.auraRingGeo = new THREE.RingGeometry(0.32, 0.56, 28);
    this.auraRingGeo.rotateX(-Math.PI * 0.5);
  }

  private ensureGlbOnSlot(
    slot: AssassinSkillVfxSlot,
    colorHex: number,
    emissiveHex: number,
    opacity: number,
  ): boolean {
    if (slot.glbBuilt && slot.glbPivot) {
      _tmpTint.setHex(colorHex).lerp(new THREE.Color(0xffffff), 0.72);
      for (let i = 0; i < slot.glbMats.length; i++) {
        const m = slot.glbMats[i];
        m.color.copy(_tmpTint);
        m.emissive.setHex(emissiveHex);
        m.emissiveIntensity = 0.36;
        m.blending = THREE.NormalBlending;
        m.depthWrite = opacity > 0.35;
        m.opacity = opacity;
      }
      return true;
    }

    if (!hasAssassinSkillVfxParts()) {
      if (!this.preloadingTriggered) {
        this.preloadingTriggered = true;
        void preloadOptionalAssSkillVfxModel();
      }
      return false;
    }

    const built = createAssassinSkillVfxGlbGroup(colorHex, emissiveHex, 0.36, opacity);
    if (!built) return false;

    slot.glbPivot = built.group;
    slot.glbMats = built.mats;
    slot.glbBuilt = true;
    slot.root.add(built.group);
    return true;
  }

  private acquireSlot(colorHex: number, emissiveHex: number, opacity: number): AssassinSkillVfxSlot {
    const recycled = this.pool.pop();
    if (recycled) {
      const hasGlb = this.ensureGlbOnSlot(recycled, colorHex, emissiveHex, opacity);
      if (recycled.glbPivot) recycled.glbPivot.visible = hasGlb;
      recycled.auraRingMesh.visible = false;
      recycled.fallbackGroup.visible = !hasGlb;
      for (let i = 0; i < recycled.fallbackMats.length; i++) {
        recycled.fallbackMats[i].opacity = opacity;
      }
      return recycled;
    }

    const root = new THREE.Group();
    root.name = 'AssassinSkillVfxPooledSlot';

    const auraRingMat = new THREE.MeshBasicMaterial({
      color: 0xdc2626,
      transparent: true,
      opacity: opacity * 0.42,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const auraRingMesh = new THREE.Mesh(this.auraRingGeo, auraRingMat);
    auraRingMesh.position.y = -0.34;
    auraRingMesh.frustumCulled = false;
    root.add(auraRingMesh);

    const fallbackGroup = new THREE.Group();
    const outerMat = new THREE.MeshBasicMaterial({
      color: 0x090205,
      transparent: true,
      opacity: opacity * 0.9,
      blending: THREE.NormalBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const innerMat = new THREE.MeshBasicMaterial({
      color: 0xdc2626,
      transparent: true,
      opacity: opacity * 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });

    const slashA = new THREE.Mesh(this.fallbackSlashArcGeo, outerMat);
    const slashB = new THREE.Mesh(this.fallbackSlashArcGeo, innerMat);
    slashB.rotation.z = Math.PI * 0.52;
    const ring = new THREE.Mesh(this.fallbackOuterRingGeo, innerMat);
    const core = new THREE.Mesh(this.fallbackCoreDiscGeo, outerMat);
    fallbackGroup.add(slashA, slashB, ring, core);
    root.add(fallbackGroup);

    const slot: AssassinSkillVfxSlot = {
      root,
      glbPivot: null,
      glbMats: [],
      glbBuilt: false,
      auraRingMesh,
      auraRingMat,
      fallbackGroup,
      fallbackMats: [outerMat, innerMat],
    };

    const hasGlb = this.ensureGlbOnSlot(slot, colorHex, emissiveHex, opacity);
    if (slot.glbPivot) slot.glbPivot.visible = hasGlb;
    slot.auraRingMesh.visible = false;
    slot.fallbackGroup.visible = !hasGlb;
    return slot;
  }

  private releaseSlot(slot: ActiveAssassinSkillVfx): void {
    this.scene.remove(slot.root);
    slot.root.visible = false;
    if (this.pool.length < MAX_POOL_SLOTS) {
      this.pool.push({
        root: slot.root,
        glbPivot: slot.glbPivot,
        glbMats: slot.glbMats,
        glbBuilt: slot.glbBuilt,
        auraRingMesh: slot.auraRingMesh,
        auraRingMat: slot.auraRingMat,
        fallbackGroup: slot.fallbackGroup,
        fallbackMats: slot.fallbackMats,
      });
    } else {
      slot.auraRingMat.dispose();
      for (let i = 0; i < slot.glbMats.length; i++) slot.glbMats[i].dispose();
      for (let i = 0; i < slot.fallbackMats.length; i++) slot.fallbackMats[i].dispose();
    }
  }

  public spawn(
    skillId: string,
    beat: string,
    origin: THREE.Vector3,
    targetPos: THREE.Vector3,
    forwardDir: THREE.Vector3,
    groundY: number,
    beatIndex: number,
    quality: QualityLevel,
    opts?: {
      visualOnly?: boolean;
      onSpawnHighlightLight?: (pos: THREE.Vector3, colorHex: number, intensity: number, radius: number) => void;
      onSpawnShadowEmbers?: (pos: THREE.Vector3, count: number, colorHex: number) => void;
      onCameraShake?: (amount: number) => void;
    },
  ): void {
    const cfg = getAssassinSkillGlbVfxConfig(skillId, beat, quality);
    _tmpForward.copy(forwardDir);
    if (_tmpForward.lengthSq() < 0.0001) _tmpForward.set(0, 0, 1);
    _tmpForward.y = 0;
    if (_tmpForward.lengthSq() < 0.0001) _tmpForward.set(0, 0, 1);
    _tmpForward.normalize();

    const yaw = Math.atan2(_tmpForward.x, _tmpForward.z);
    _tmpRight.set(_tmpForward.z, 0, -_tmpForward.x);

    if (cfg.placeAt === 'target') {
      _tmpSpawnPos.set(targetPos.x, Math.max(groundY + cfg.yOffset, targetPos.y + 0.25), targetPos.z);
    } else if (cfg.placeAt === 'origin') {
      _tmpSpawnPos.set(origin.x, groundY + cfg.yOffset, origin.z);
    } else {
      _tmpSpawnPos.copy(origin).addScaledVector(_tmpForward, 1.05);
      _tmpSpawnPos.y = Math.max(groundY + cfg.yOffset, origin.y + 0.14);
    }

    // Avoid spawning overlapping wolf GLB clones on every rapid multi-hit sub-beat or mark setup beat
    if (
      beat === 'ass_eclipse_mark' ||
      (beat === 'ass_umbral_hit' && beatIndex !== 0 && beatIndex !== 3) ||
      (beat === 'ass_sovereign_rift' && beatIndex !== 1) ||
      (beat === 'wolf_vortex_pull' && beatIndex !== 0)
    ) {
      return;
    }

    const layerCount = Math.max(1, Math.min(2, cfg.layers));
    const altSign = beatIndex % 2 === 0 ? 1 : -1;
    const surgeDist = (cfg as { surgeDist?: number }).surgeDist ?? 0.85;

    for (let layer = 0; layer < layerCount; layer++) {
      if (this.active.length >= MAX_ACTIVE_SLOTS) {
        const oldest = this.active.shift();
        if (oldest) this.releaseSlot(oldest);
      }

      // Layer 0: main upright Alpha Wolf charging forward
      // Layer 1 & 2: sleek flanking spectral wolves offset diagonally left/right behind the lead
      const sideSign = layer === 0 ? 0 : layer === 1 ? altSign : -altSign;
      const layerScaleMult = layer === 0 ? 1.0 : 0.72;
      const layerOp = cfg.opacity * (layer === 0 ? 1.0 : 0.68);
      const layerDuration = cfg.duration + layer * 0.05;

      const slot = this.acquireSlot(
        cfg.colorHex,
        cfg.emissiveHex,
        layerOp,
      );

      slot.root.visible = true;
      slot.root.position.copy(_tmpSpawnPos);
      if (layer > 0) {
        slot.root.position.addScaledVector(_tmpRight, sideSign * 0.78);
        slot.root.position.addScaledVector(_tmpForward, -0.45);
        slot.root.position.y += 0.14;
      }

      // Strictly 'YXZ' order so wolf stands upright (+Y up, +Z snout aligned to yaw) without flipping
      const yawOffset = layer === 0 ? 0 : sideSign * 0.24;
      const bankRoll = layer === 0 ? cfg.rollBase * altSign : sideSign * 0.16;
      slot.root.rotation.set(cfg.tiltX, yaw + yawOffset, bankRoll, 'YXZ');
      slot.root.scale.setScalar(cfg.baseScale * layerScaleMult * 0.78);
      this.scene.add(slot.root);

      this.active.push({
        ...slot,
        age: 0,
        maxAge: layerDuration,
        startScale: cfg.baseScale * layerScaleMult,
        endScale: cfg.endScale * layerScaleMult,
        baseOpacity: layerOp,
        spinY: cfg.spinY * (layer === 0 ? altSign : -sideSign),
        spinZ: cfg.spinZ * altSign,
        surgeSpeed: (surgeDist * (layer === 0 ? 1.0 : 0.75)) / Math.max(0.15, layerDuration),
        dir: _tmpForward.clone(),
      });
    }

    // High / Medium quality accents (skip local camera shake if triggered by remote player)
    if (cfg.pointLightIntensity > 0 && opts?.onSpawnHighlightLight) {
      opts.onSpawnHighlightLight(_tmpSpawnPos, 0xdc2626, cfg.pointLightIntensity, 14);
    }
    if (cfg.emberCount > 0 && opts?.onSpawnShadowEmbers) {
      opts.onSpawnShadowEmbers(_tmpSpawnPos, cfg.emberCount, 0xf43f5e);
    }
    if (!opts?.visualOnly && cfg.extraShake > 0 && opts?.onCameraShake) {
      opts.onCameraShake(cfg.extraShake);
    }
  }

  public update(dt: number): void {
    for (let i = this.active.length - 1; i >= 0; i--) {
      const fx = this.active[i];
      fx.age += dt;
      const p = fx.age / fx.maxAge;
      if (p >= 1) {
        this.active.splice(i, 1);
        this.releaseSlot(fx);
        continue;
      }

      // Explosive predatory pop-in over first 18%, then commanding expansion & forward lunge
      const popIn = Math.min(1, p / 0.16);
      const popEase = 1 - Math.pow(1 - popIn, 3);
      const growEase = 1 - Math.pow(1 - p, 1.9);
      const targetScale = THREE.MathUtils.lerp(fx.startScale, fx.endScale, growEase);
      const scale = targetScale * THREE.MathUtils.lerp(0.68, 1.0, popEase);
      fx.root.scale.setScalar(scale);

      // Lunge forward along target facing direction without tumbling
      const surgeDamp = 1 - p * 0.55;
      fx.root.position.addScaledVector(fx.dir, fx.surgeSpeed * surgeDamp * dt);
      fx.root.rotation.y += fx.spinY * dt;
      fx.root.rotation.z += fx.spinZ * dt;

      const fadeIn = Math.min(1, p / 0.10);
      const fadeOut = p > 0.62 ? Math.pow(Math.max(0, (1 - p) / 0.38), 1.35) : 1;
      const alpha = fx.baseOpacity * fadeIn * fadeOut;

      fx.auraRingMesh.rotation.y += dt * 4.5;
      fx.auraRingMat.opacity = Math.max(0, alpha * 0.48);

      for (let m = 0; m < fx.glbMats.length; m++) {
        const mat = fx.glbMats[m];
        mat.opacity = alpha;
        mat.depthWrite = alpha > 0.35;
      }
      for (let m = 0; m < fx.fallbackMats.length; m++) {
        fx.fallbackMats[m].opacity = m === 0 ? alpha * 0.9 : alpha * 0.85;
      }
    }
  }

  public dispose(): void {
    for (let i = 0; i < this.active.length; i++) {
      const fx = this.active[i];
      this.scene.remove(fx.root);
      fx.auraRingMat.dispose();
      for (let m = 0; m < fx.glbMats.length; m++) fx.glbMats[m].dispose();
      for (let m = 0; m < fx.fallbackMats.length; m++) fx.fallbackMats[m].dispose();
    }
    this.active.length = 0;

    for (let i = 0; i < this.pool.length; i++) {
      const slot = this.pool[i];
      slot.auraRingMat.dispose();
      for (let m = 0; m < slot.glbMats.length; m++) slot.glbMats[m].dispose();
      for (let m = 0; m < slot.fallbackMats.length; m++) slot.fallbackMats[m].dispose();
    }
    this.pool.length = 0;

    this.auraRingGeo.dispose();
    this.fallbackOuterRingGeo.dispose();
    this.fallbackSlashArcGeo.dispose();
    this.fallbackCoreDiscGeo.dispose();
  }
}
