import * as THREE from 'three';
import type { SkillKitId, SkillSlot } from '../skills';
import {
  _tmpDir,
  _tmpVec,
  type CharacterRig,
  type SkillEvent,
  smoothEnvelope,
} from './types';

export interface SkillPoseState {
  skillKit: SkillKitId;
  skillSlot: SkillSlot;
  skillId?: string | null;
  skillSlotIndex?: number;
  posePreset?: string | null;
  vfxPreset?: string | null;
  skillElapsed: number;
  skillDuration: number;
  skillBeatsFired: number;
  shieldHiddenForThrow: boolean;
  bowAimPitch: number;
  bowDrawAmount: number;
  bowIkTarget: number;
  bowRecoilFollow: number;
  bowHeadYawOverride: number | null;
  bowHeadPitchOverride: number | null;
  targetCombatForwardSpeed: number;
  targetSlashLight: number;
  pelvisYaw: number;
  pelvisPitchFlip: number;
  spinYawAdditive: number;
  spineLeanX: number;
  spineTwistY: number;
  leftHipX: number;
  rightHipX: number;
  leftKneeSwing: number;
  rightKneeSwing: number;
  leftShoulderX: number;
  leftShoulderY: number;
  leftShoulderZ: number;
  leftElbowX: number;
  leftWristX: number;
  leftWristY: number;
  rightShoulderX: number;
  rightShoulderY: number;
  rightShoulderZ: number;
  rightElbowX: number;
  rightWristX: number;
  rightWristY: number;
  slashOpacity: number;
  slashScale: number;
  slashProgress: number;
  leftSlashOpacity: number;
  leftSlashScale: number;
  leftSlashProgress: number;
  bashOpacity: number;
  bashScale: number;
  bashProgress: number;
  wingBurstSpread: number;
  transformAuraBoost: number;
  customPelvisYOverride: number | null;
  pendingSkillJumpVel: number | null;
  refreshVisibilityNeeded: boolean;
  skillFinished: boolean;
}

export function evaluateSkillChoreography(
  state: SkillPoseState,
  group: THREE.Group,
  rig: CharacterRig,
  slashCrescentGeo: THREE.BufferGeometry,
  getLeftHandWorldPos: (out: THREE.Vector3) => THREE.Vector3,
  onSkillEvent?: (ev: SkillEvent) => void,
): void {
  const p = Math.min(1, state.skillElapsed / state.skillDuration);

  const emitBeat = (beat: string, beatIndex = 0, customOrigin?: THREE.Vector3, customDir?: THREE.Vector3) => {
    if (!onSkillEvent) return;
    group.updateMatrixWorld(true);
    _tmpDir.set(0, 0, 1).applyQuaternion(group.quaternion).normalize();
    if (customDir) _tmpDir.copy(customDir).normalize();
    if (customOrigin) {
      _tmpVec.copy(customOrigin);
    } else {
      _tmpVec.copy(group.position).addScaledVector(_tmpDir, 1.5);
      _tmpVec.y += 1.25;
    }
    onSkillEvent({
      kit: state.skillKit,
      slot: state.skillSlot,
      beat,
      worldOrigin: _tmpVec.clone(),
      forwardDir: _tmpDir.clone(),
      beatIndex,
      skillId: state.skillId ?? undefined,
      skillSlotIndex: state.skillSlotIndex,
      vfxPreset: state.vfxPreset ?? undefined,
    });
  };

  const evaluateDualSwordPreset = (preset: string): boolean => {
    if (preset === 'ds_cross_cleave') {
      const coil = p < 0.24 ? smoothEnvelope(p / 0.24) : 1 - smoothEnvelope(Math.max(0, (p - 0.24) / 0.14));
      const cleave = p >= 0.24 ? Math.sin(Math.min(1, (p - 0.24) / 0.56) * Math.PI) : 0;
      state.targetCombatForwardSpeed = 0;
      state.leftHipX = -0.42 * cleave;
      state.rightHipX = 0.28 * cleave;
      state.leftKneeSwing = 0.72 * cleave;
      state.rightKneeSwing = 0.48 * cleave;
      state.spineLeanX = -0.18 * coil + 0.36 * cleave;
      state.spineTwistY = -0.28 * coil + 0.22 * cleave;
      state.leftShoulderX = -1.95 * coil - 0.35 * cleave;
      state.leftShoulderZ = -0.82 * coil + 0.45 * cleave;
      state.leftElbowX = -0.85 * coil - 0.18 * cleave;
      state.leftWristX = -0.22 * cleave;
      state.rightShoulderX = -1.95 * coil - 0.35 * cleave;
      state.rightShoulderZ = 0.82 * coil - 0.45 * cleave;
      state.rightElbowX = -0.85 * coil - 0.18 * cleave;
      state.rightWristX = -0.22 * cleave;
      if (p > 0.22 && p < 0.82) {
        const w = Math.sin(((p - 0.22) / 0.60) * Math.PI);
        state.slashOpacity = w * 0.62;
        state.slashScale = 1.24 + w * 0.22;
        state.slashProgress = smoothEnvelope((p - 0.22) / 0.60);
        state.leftSlashOpacity = w * 0.58;
        state.leftSlashScale = 1.24 + w * 0.22;
        state.leftSlashProgress = state.slashProgress;
        if (rig.slashTrailMesh.geometry !== slashCrescentGeo) rig.slashTrailMesh.geometry = slashCrescentGeo;
        if (rig.leftSlashTrailMesh.geometry !== slashCrescentGeo) rig.leftSlashTrailMesh.geometry = slashCrescentGeo;
        rig.slashTrailMesh.position.set(0.08, 1.26, 0.46);
        rig.slashTrailMesh.rotation.set(Math.PI * 0.34, -0.68, 0.44);
        rig.leftSlashTrailMesh.position.set(-0.08, 1.26, 0.46);
        rig.leftSlashTrailMesh.rotation.set(Math.PI * 0.34, 0.68, -0.44);
        state.targetSlashLight = w * 2.6;
        rig.slashLight.color.setHex(0x0284c7);
      }
      if (state.skillBeatsFired === 0 && p >= 0.34) {
        state.skillBeatsFired = 1;
        emitBeat('ds_impact', 0);
      }
      return true;
    }

    if (preset === 'ds_cyclone_spin') {
      const spinEase = smoothEnvelope(THREE.MathUtils.clamp((p - 0.08) / 0.82, 0, 1));
      const active = p > 0.08 && p < 0.88 ? Math.sin(((p - 0.08) / 0.80) * Math.PI) : 0;
      state.spinYawAdditive = -Math.PI * 4 * spinEase;
      state.targetCombatForwardSpeed = 0;
      state.leftHipX = -0.35 * active;
      state.rightHipX = 0.25 * active;
      state.leftKneeSwing = 0.58;
      state.rightKneeSwing = 0.52;
      state.spineLeanX = 0.24 * active;
      state.leftShoulderX = -1.36 * active;
      state.leftShoulderZ = -1.12 * active;
      state.leftElbowX = -0.22;
      state.rightShoulderX = -1.36 * active;
      state.rightShoulderZ = 1.12 * active;
      state.rightElbowX = -0.22;
      if (p > 0.10 && p < 0.88) {
        state.slashOpacity = active * 0.64;
        state.slashScale = 1.38 + active * 0.25;
        state.slashProgress = (p - 0.10) / 0.78;
        state.leftSlashOpacity = active * 0.6;
        state.leftSlashScale = 1.38 + active * 0.25;
        state.leftSlashProgress = state.slashProgress;
        if (rig.slashTrailMesh.geometry !== slashCrescentGeo) rig.slashTrailMesh.geometry = slashCrescentGeo;
        if (rig.leftSlashTrailMesh.geometry !== slashCrescentGeo) rig.leftSlashTrailMesh.geometry = slashCrescentGeo;
        rig.slashTrailMesh.position.set(0, 1.18, 0.22);
        rig.slashTrailMesh.rotation.set(Math.PI * 0.5, 0, -spinEase * Math.PI * 2);
        rig.leftSlashTrailMesh.position.set(0, 1.34, 0.22);
        rig.leftSlashTrailMesh.rotation.set(Math.PI * 0.5, 0, -spinEase * Math.PI * 2 + Math.PI);
        state.targetSlashLight = active * 3.0;
        rig.slashLight.color.setHex(0xd97706);
      }
      if (state.skillBeatsFired === 0 && p >= 0.24) {
        state.skillBeatsFired = 1;
        emitBeat('ds_spin', 0);
      }
      if (state.skillBeatsFired === 1 && p >= 0.58) {
        state.skillBeatsFired = 2;
        emitBeat('ds_impact', 1);
      }
      return true;
    }

    if (preset === 'ds_twin_lunge') {
      const lunge = p > 0.14 && p < 0.52 ? Math.sin(((p - 0.14) / 0.38) * Math.PI) : 0;
      const fin = p >= 0.54 && p < 0.90 ? Math.sin(((p - 0.54) / 0.36) * Math.PI) : 0;
      state.targetCombatForwardSpeed = 0;
      state.leftHipX = -0.62 * lunge - 0.36 * fin;
      state.rightHipX = 0.42 * lunge - 0.28 * fin;
      state.leftKneeSwing = 0.88 * lunge + 0.54 * fin;
      state.rightKneeSwing = 0.36;
      state.spineLeanX = 0.44 * lunge + 0.2 * fin;
      state.spineTwistY = -0.32 * lunge + 0.42 * fin;
      state.leftShoulderX = -1.56 * lunge - 1.48 * fin;
      state.leftShoulderZ = -0.14 - 0.52 * fin;
      state.leftElbowX = -0.08 * lunge - 0.28 * fin;
      state.rightShoulderX = -1.56 * lunge - 1.48 * fin;
      state.rightShoulderZ = 0.14 + 0.52 * fin;
      state.rightElbowX = -0.08 * lunge - 0.28 * fin;
      if (lunge > 0.08) {
        state.bashOpacity = lunge * 0.66;
        state.bashScale = 1.06 + lunge * 0.3;
        state.bashProgress = (p - 0.14) / 0.38;
        rig.bashTrailMesh.position.set(0, 1.24, 1.38);
        state.targetSlashLight = lunge * 2.8;
        rig.slashLight.color.setHex(0xd97706);
      } else if (fin > 0.08) {
        state.slashOpacity = fin * 0.62;
        state.slashScale = 1.32;
        state.slashProgress = (p - 0.54) / 0.36;
        state.leftSlashOpacity = fin * 0.62;
        state.leftSlashScale = 1.32;
        state.leftSlashProgress = state.slashProgress;
        if (rig.slashTrailMesh.geometry !== slashCrescentGeo) rig.slashTrailMesh.geometry = slashCrescentGeo;
        if (rig.leftSlashTrailMesh.geometry !== slashCrescentGeo) rig.leftSlashTrailMesh.geometry = slashCrescentGeo;
        rig.slashTrailMesh.position.set(0.14, 1.3, 0.45);
        rig.slashTrailMesh.rotation.set(Math.PI * 0.44, -0.5, 0.28);
        rig.leftSlashTrailMesh.position.set(-0.14, 1.3, 0.45);
        rig.leftSlashTrailMesh.rotation.set(Math.PI * 0.44, 0.5, -0.28);
        state.targetSlashLight = fin * 2.8;
        rig.slashLight.color.setHex(0x0284c7);
      }
      if (state.skillBeatsFired === 0 && p >= 0.26) {
        state.skillBeatsFired = 1;
        emitBeat('ds_lunge', 0);
      }
      if (state.skillBeatsFired === 1 && p >= 0.66) {
        state.skillBeatsFired = 2;
        emitBeat('ds_impact', 1);
      }
      return true;
    }

    if (preset === 'ds_blossom_flurry') {
      const sub = Math.min(3.99, p * 4);
      const idx = Math.floor(sub);
      const lt = sub - idx;
      const wave = Math.sin(lt * Math.PI);
      const isLeft = idx % 2 === 1;
      state.targetCombatForwardSpeed = 0;
      state.spineTwistY = (isLeft ? -0.78 : 0.78) * wave;
      state.spineLeanX = 0.28 * wave;
      state.leftHipX = -0.38 * wave;
      state.rightHipX = 0.26 * wave;
      state.leftShoulderX = isLeft ? -1.48 * wave - 0.25 : -0.45;
      state.leftShoulderZ = isLeft ? -0.92 + 1.32 * wave : -0.2;
      state.rightShoulderX = !isLeft ? -1.48 * wave - 0.25 : -0.45;
      state.rightShoulderZ = !isLeft ? 0.92 - 1.32 * wave : 0.2;
      state.leftElbowX = -0.2;
      state.rightElbowX = -0.2;
      if (isLeft) {
        state.leftSlashOpacity = wave * 0.62;
        state.leftSlashScale = 1.34;
        state.leftSlashProgress = lt;
        if (rig.leftSlashTrailMesh.geometry !== slashCrescentGeo) rig.leftSlashTrailMesh.geometry = slashCrescentGeo;
        rig.leftSlashTrailMesh.position.set(0, 1.28, 0.4);
        rig.leftSlashTrailMesh.rotation.set(Math.PI * 0.42, 0.55, -0.32);
      } else {
        state.slashOpacity = wave * 0.62;
        state.slashScale = 1.34;
        state.slashProgress = lt;
        if (rig.slashTrailMesh.geometry !== slashCrescentGeo) rig.slashTrailMesh.geometry = slashCrescentGeo;
        rig.slashTrailMesh.position.set(0, 1.28, 0.4);
        rig.slashTrailMesh.rotation.set(Math.PI * 0.42, -0.55, 0.32);
      }
      state.targetSlashLight = wave * 2.8;
      rig.slashLight.color.setHex(idx === 3 ? 0xbe123c : 0xd97706);
      const beatTimes = [0.12, 0.36, 0.60, 0.84];
      while (state.skillBeatsFired < beatTimes.length && p >= beatTimes[state.skillBeatsFired]) {
        const bIdx = state.skillBeatsFired;
        state.skillBeatsFired++;
        emitBeat(bIdx === 3 ? 'ds_impact' : 'ds_flurry', bIdx);
      }
      return true;
    }

    if (preset === 'ds_crimson_x_slam') {
      if (state.skillBeatsFired === 0 && p >= 0.06) {
        state.skillBeatsFired = 1;
        state.pendingSkillJumpVel = 7.4;
        emitBeat('ds_charge', 0);
      }
      const raiseW = p < 0.44 ? smoothEnvelope(p / 0.26) : 1 - smoothEnvelope(Math.max(0, (p - 0.44) / 0.14));
      const slamW = p >= 0.44 ? smoothEnvelope((p - 0.44) / 0.16) * (1 - smoothEnvelope(Math.max(0, (p - 0.80) / 0.20))) : 0;
      state.targetCombatForwardSpeed = 0;
      state.leftHipX = -0.45 * raiseW - 0.74 * slamW;
      state.rightHipX = -0.35 * raiseW + 0.34 * slamW;
      state.leftKneeSwing = 0.65 * raiseW + 1.38 * slamW;
      state.rightKneeSwing = 0.55 * raiseW + 1.42 * slamW;
      state.spineLeanX = -0.26 * raiseW + 0.48 * slamW;
      state.leftShoulderX = -2.48 * raiseW - 0.88 * slamW;
      state.leftShoulderZ = -0.44 * raiseW + 0.36 * slamW;
      state.leftElbowX = -0.42 * raiseW - 0.16 * slamW;
      state.rightShoulderX = -2.48 * raiseW - 0.88 * slamW;
      state.rightShoulderZ = 0.44 * raiseW - 0.36 * slamW;
      state.rightElbowX = -0.42 * raiseW - 0.16 * slamW;
      if (slamW > 0.15) {
        state.customPelvisYOverride = THREE.MathUtils.lerp(0.92, 0.56, slamW);
        state.slashOpacity = slamW * 0.68;
        state.slashScale = 1.46;
        state.slashProgress = smoothEnvelope((p - 0.44) / 0.42);
        state.leftSlashOpacity = slamW * 0.68;
        state.leftSlashScale = 1.46;
        state.leftSlashProgress = state.slashProgress;
        if (rig.slashTrailMesh.geometry !== slashCrescentGeo) rig.slashTrailMesh.geometry = slashCrescentGeo;
        if (rig.leftSlashTrailMesh.geometry !== slashCrescentGeo) rig.leftSlashTrailMesh.geometry = slashCrescentGeo;
        rig.slashTrailMesh.position.set(0.08, 0.92, 0.62);
        rig.slashTrailMesh.rotation.set(Math.PI * 0.26, -0.78, 0.52);
        rig.leftSlashTrailMesh.position.set(-0.08, 0.92, 0.62);
        rig.leftSlashTrailMesh.rotation.set(Math.PI * 0.26, 0.78, -0.52);
      }
      state.targetSlashLight = Math.max(raiseW * 1.8, slamW * 3.6);
      rig.slashLight.color.setHex(0xbe123c);
      if (state.skillBeatsFired === 1 && p >= 0.48) {
        state.skillBeatsFired = 2;
        emitBeat('ds_slam', 1);
      }
      return true;
    }

    if (preset === 'ds_tempest_vortex') {
      const spinT = smoothEnvelope(THREE.MathUtils.clamp((p - 0.06) / 0.84, 0, 1));
      const active = p > 0.06 && p < 0.92 ? Math.sin(((p - 0.06) / 0.86) * Math.PI) : 0;
      state.spinYawAdditive = -Math.PI * 6 * spinT;
      state.targetCombatForwardSpeed = 0;
      state.spineLeanX = 0.26 * active;
      state.leftHipX = -0.32 * active;
      state.rightHipX = 0.24 * active;
      state.leftShoulderX = -1.42 * active;
      state.leftShoulderZ = -1.25 * active;
      state.rightShoulderX = -1.42 * active;
      state.rightShoulderZ = 1.25 * active;
      state.slashOpacity = active * 0.7;
      state.slashScale = 1.54 + active * 0.28;
      state.slashProgress = (p * 2.4) % 1;
      state.leftSlashOpacity = active * 0.68;
      state.leftSlashScale = 1.54 + active * 0.28;
      state.leftSlashProgress = (p * 2.4 + 0.5) % 1;
      if (rig.slashTrailMesh.geometry !== slashCrescentGeo) rig.slashTrailMesh.geometry = slashCrescentGeo;
      if (rig.leftSlashTrailMesh.geometry !== slashCrescentGeo) rig.leftSlashTrailMesh.geometry = slashCrescentGeo;
      rig.slashTrailMesh.position.set(0, 1.16, 0.24);
      rig.slashTrailMesh.rotation.set(Math.PI * 0.5, 0.16, -spinT * Math.PI * 3);
      rig.leftSlashTrailMesh.position.set(0, 1.38, 0.24);
      rig.leftSlashTrailMesh.rotation.set(Math.PI * 0.5, -0.16, -spinT * Math.PI * 3 + Math.PI);
      state.targetSlashLight = active * 3.4;
      rig.slashLight.color.setHex(0xb45309);
      const marks = [0.2, 0.5, 0.78];
      while (state.skillBeatsFired < marks.length && p >= marks[state.skillBeatsFired]) {
        const idx = state.skillBeatsFired;
        state.skillBeatsFired++;
        emitBeat(idx === 2 ? 'ds_impact' : 'ds_vortex', idx);
      }
      return true;
    }

    if (preset === 'ds_ascension_upper') {
      if (p < 0.34) {
        const up = Math.sin((p / 0.34) * Math.PI);
        state.targetCombatForwardSpeed = 0;
        state.spineLeanX = -0.24 * up;
        state.leftShoulderX = -2.42 * up;
        state.leftShoulderZ = -0.28;
        state.rightShoulderX = -2.42 * up;
        state.rightShoulderZ = 0.28;
        state.slashOpacity = up * 0.64;
        state.slashScale = 1.38;
        state.slashProgress = p / 0.34;
        state.leftSlashOpacity = up * 0.64;
        state.leftSlashScale = 1.38;
        state.leftSlashProgress = state.slashProgress;
        if (rig.slashTrailMesh.geometry !== slashCrescentGeo) rig.slashTrailMesh.geometry = slashCrescentGeo;
        if (rig.leftSlashTrailMesh.geometry !== slashCrescentGeo) rig.leftSlashTrailMesh.geometry = slashCrescentGeo;
        rig.slashTrailMesh.position.set(0.16, 1.4, 0.45);
        rig.slashTrailMesh.rotation.set(0, Math.PI * 0.5, -0.45);
        rig.leftSlashTrailMesh.position.set(-0.16, 1.4, 0.45);
        rig.leftSlashTrailMesh.rotation.set(0, Math.PI * 0.5, 0.45);
        if (state.skillBeatsFired === 0 && p >= 0.16) {
          state.skillBeatsFired = 1;
          emitBeat('ds_upper', 0);
        }
      } else {
        if (state.skillBeatsFired === 1) {
          state.skillBeatsFired = 2;
          state.pendingSkillJumpVel = 10.2;
          emitBeat('ds_jump', 1);
        }
        const airT = THREE.MathUtils.clamp((p - 0.34) / 0.42, 0, 1);
        const dive = smoothEnvelope(THREE.MathUtils.clamp((p - 0.58) / 0.24, 0, 1));
        state.pelvisPitchFlip = Math.PI * 2 * smoothEnvelope(airT);
        state.targetCombatForwardSpeed = 0;
        state.spineLeanX = 0.46;
        state.leftHipX = THREE.MathUtils.lerp(-1.1, -0.74, dive);
        state.rightHipX = THREE.MathUtils.lerp(-1.0, 0.3, dive);
        state.leftKneeSwing = THREE.MathUtils.lerp(1.75, 1.4, dive);
        state.rightKneeSwing = THREE.MathUtils.lerp(1.7, 1.4, dive);
        state.leftShoulderX = THREE.MathUtils.lerp(-1.9, -1.04, dive);
        state.rightShoulderX = THREE.MathUtils.lerp(-1.9, -1.04, dive);
        state.leftWristX = THREE.MathUtils.lerp(-0.3, 0.7, dive);
        state.rightWristX = THREE.MathUtils.lerp(-0.3, 0.7, dive);
        if (p >= 0.78) state.customPelvisYOverride = 0.56;
        state.targetSlashLight = 3.2;
        rig.slashLight.color.setHex(0xd97706);
        if (state.skillBeatsFired === 2 && p >= 0.80) {
          state.skillBeatsFired = 3;
          emitBeat('ds_slam', 2);
        }
      }
      return true;
    }

    if (preset === 'ds_phantom_barrage') {
      if (p < 0.72) {
        const sub = (p / 0.72) * 5;
        const idx = Math.min(4, Math.floor(sub));
        const lt = sub - idx;
        const wave = Math.sin(lt * Math.PI);
        const isLeft = idx % 2 === 1;
        state.targetCombatForwardSpeed = 0;
        state.spineTwistY = (isLeft ? -0.82 : 0.82) * wave;
        state.spineLeanX = 0.34 * wave;
        state.leftShoulderX = isLeft ? -1.48 * wave - 0.3 : -0.42;
        state.leftShoulderZ = isLeft ? -0.95 + 1.38 * wave : -0.2;
        state.rightShoulderX = !isLeft ? -1.48 * wave - 0.3 : -0.42;
        state.rightShoulderZ = !isLeft ? 0.95 - 1.38 * wave : 0.2;
        if (isLeft) {
          state.leftSlashOpacity = wave * 0.66;
          state.leftSlashScale = 1.42;
          state.leftSlashProgress = lt;
          if (rig.leftSlashTrailMesh.geometry !== slashCrescentGeo) rig.leftSlashTrailMesh.geometry = slashCrescentGeo;
          rig.leftSlashTrailMesh.position.set(0, 1.28, 0.44);
          rig.leftSlashTrailMesh.rotation.set(Math.PI * 0.44, 0.56, -0.26);
        } else {
          state.slashOpacity = wave * 0.66;
          state.slashScale = 1.42;
          state.slashProgress = lt;
          if (rig.slashTrailMesh.geometry !== slashCrescentGeo) rig.slashTrailMesh.geometry = slashCrescentGeo;
          rig.slashTrailMesh.position.set(0, 1.28, 0.44);
          rig.slashTrailMesh.rotation.set(Math.PI * 0.44, -0.56, 0.26);
        }
        state.targetSlashLight = wave * 3.1;
        rig.slashLight.color.setHex(0xbe123c);
        const beatMarks = [0.10, 0.24, 0.38, 0.52, 0.66];
        while (state.skillBeatsFired < beatMarks.length && p >= beatMarks[state.skillBeatsFired]) {
          const bIdx = state.skillBeatsFired;
          state.skillBeatsFired++;
          emitBeat('ds_flurry', bIdx);
        }
      } else {
        const thrustW = smoothEnvelope((p - 0.72) / 0.16) * (1 - smoothEnvelope(Math.max(0, (p - 0.90) / 0.10)));
        state.targetCombatForwardSpeed = 0;
        state.spineLeanX = 0.38 * thrustW;
        state.leftShoulderX = -1.52 * thrustW;
        state.rightShoulderX = -1.52 * thrustW;
        state.bashOpacity = thrustW * 0.68;
        state.bashScale = 1.18 + thrustW * 0.34;
        state.bashProgress = (p - 0.72) / 0.28;
        rig.bashTrailMesh.position.set(0, 1.24, 1.38);
        state.targetSlashLight = thrustW * 3.5;
        rig.slashLight.color.setHex(0x9f1239);
        if (state.skillBeatsFired === 5 && p >= 0.78) {
          state.skillBeatsFired = 6;
          emitBeat('ds_wave', 5);
        }
      }
      return true;
    }

    if (preset === 'ds_valkyrie_judgement') {
      if (p < 0.30) {
        const gather = smoothEnvelope(p / 0.24);
        state.transformAuraBoost = gather * 1.1;
        state.spineLeanX = -0.22 * gather;
        state.leftHipX = -0.34 * gather;
        state.rightHipX = -0.34 * gather;
        state.leftKneeSwing = 0.68 * gather;
        state.rightKneeSwing = 0.68 * gather;
        state.leftShoulderX = -2.45 * gather;
        state.leftShoulderZ = -0.45 * gather;
        state.rightShoulderX = -2.45 * gather;
        state.rightShoulderZ = 0.45 * gather;
        state.targetSlashLight = gather * 2.6;
        rig.slashLight.color.setHex(0xd97706);
        if (state.skillBeatsFired === 0 && p >= 0.10) {
          state.skillBeatsFired = 1;
          emitBeat('ds_judgement_cast', 0);
        }
      } else if (p < 0.70) {
        const spinT = smoothEnvelope((p - 0.30) / 0.40);
        const sub = ((p - 0.30) / 0.40) * 4;
        const idx = Math.min(3, Math.floor(sub));
        const lt = sub - idx;
        const wave = Math.sin(lt * Math.PI);
        state.spinYawAdditive = -Math.PI * 4 * spinT;
        state.targetCombatForwardSpeed = 0;
        state.transformAuraBoost = 1.25;
        state.spineLeanX = 0.28 * wave;
        state.leftShoulderX = -1.45;
        state.leftShoulderZ = -1.15;
        state.rightShoulderX = -1.45;
        state.rightShoulderZ = 1.15;
        state.slashOpacity = 0.68;
        state.slashScale = 1.56;
        state.slashProgress = lt;
        state.leftSlashOpacity = 0.68;
        state.leftSlashScale = 1.56;
        state.leftSlashProgress = (lt + 0.5) % 1;
        if (rig.slashTrailMesh.geometry !== slashCrescentGeo) rig.slashTrailMesh.geometry = slashCrescentGeo;
        if (rig.leftSlashTrailMesh.geometry !== slashCrescentGeo) rig.leftSlashTrailMesh.geometry = slashCrescentGeo;
        rig.slashTrailMesh.position.set(0, 1.22, 0.28);
        rig.slashTrailMesh.rotation.set(Math.PI * 0.48, -0.25, -spinT * Math.PI * 2);
        rig.leftSlashTrailMesh.position.set(0, 1.38, 0.28);
        rig.leftSlashTrailMesh.rotation.set(Math.PI * 0.48, 0.25, -spinT * Math.PI * 2 + Math.PI);
        state.targetSlashLight = 3.6;
        rig.slashLight.color.setHex(0xbe123c);
        const flurryMarks = [0.36, 0.48, 0.60];
        while (state.skillBeatsFired - 1 < flurryMarks.length && p >= flurryMarks[state.skillBeatsFired - 1]) {
          const bIdx = state.skillBeatsFired;
          state.skillBeatsFired++;
          emitBeat('ds_judgement_flurry', bIdx);
        }
      } else {
        const finW = smoothEnvelope((p - 0.70) / 0.14) * (1 - smoothEnvelope(Math.max(0, (p - 0.88) / 0.12)));
        state.transformAuraBoost = finW * 1.5;
        state.spineLeanX = 0.48 * finW;
        state.leftHipX = -0.68 * finW;
        state.rightHipX = 0.34 * finW;
        state.leftKneeSwing = 1.32 * finW;
        state.rightKneeSwing = 1.36 * finW;
        state.leftShoulderX = -1.08 * finW;
        state.rightShoulderX = -1.08 * finW;
        state.leftWristX = 0.64 * finW;
        state.rightWristX = 0.64 * finW;
        state.customPelvisYOverride = THREE.MathUtils.lerp(0.92, 0.56, finW);
        state.targetSlashLight = finW * 4.2;
        rig.slashLight.color.setHex(0xb45309);
        if (state.skillBeatsFired === 4 && p >= 0.76) {
          state.skillBeatsFired = 5;
          emitBeat('ds_judgement_finish', 4);
        }
      }
      return true;
    }

    return false;
  };

  if (state.skillKit === 'normal_sword') {
    if (state.posePreset && evaluateDualSwordPreset(state.posePreset)) {
      if (p >= 1) {
        state.skillFinished = true;
        state.shieldHiddenForThrow = false;
        state.refreshVisibilityNeeded = true;
      }
      return;
    }
    if (state.skillSlot === 1) {
      const thrustPhase =
        p < 0.44
          ? smoothEnvelope(Math.max(0, (p - 0.12) / 0.24)) *
            (1 - smoothEnvelope(Math.max(0, (p - 0.36) / 0.12)))
          : 0;
      const liftPhase =
        p >= 0.40
          ? smoothEnvelope((p - 0.40) / 0.24) * (1 - smoothEnvelope(Math.max(0, (p - 0.72) / 0.28)))
          : 0;
      const lungePulse = p > 0.16 && p < 0.40 ? Math.sin(((p - 0.16) / 0.24) * Math.PI) : 0;
      void lungePulse;
      state.targetCombatForwardSpeed = 0;

      state.leftHipX = -0.45 * (thrustPhase + liftPhase * 0.7);
      state.rightHipX = 0.25 * thrustPhase - 0.35 * liftPhase;
      state.leftKneeSwing = 0.72 * (thrustPhase + liftPhase * 0.6);
      state.rightKneeSwing = 0.42;
      state.spineLeanX = 0.34 * thrustPhase - 0.18 * liftPhase;
      state.spineTwistY = -0.42 * thrustPhase + 0.56 * liftPhase;

      state.rightShoulderX = -1.52 * thrustPhase - 2.35 * liftPhase;
      state.rightShoulderZ = 0.12 + 0.38 * liftPhase;
      state.rightShoulderY = 0.15 * thrustPhase - 0.42 * liftPhase;
      state.rightElbowX = -0.14 * thrustPhase - 0.28 * liftPhase;
      state.rightWristX = -0.15 * thrustPhase - 0.55 * liftPhase;

      // Off-hand second sword lunges and uppercuts in crossed dual-blade sequence
      state.leftShoulderX = -1.48 * thrustPhase - 2.28 * liftPhase;
      state.leftShoulderZ = -0.14 - 0.38 * liftPhase;
      state.leftShoulderY = -0.12 * thrustPhase + 0.42 * liftPhase;
      state.leftElbowX = -0.16 * thrustPhase - 0.28 * liftPhase;
      state.leftWristX = -0.15 * thrustPhase - 0.52 * liftPhase;

      if (p >= 0.22 && p <= 0.48) {
        const w = Math.sin(((p - 0.22) / 0.26) * Math.PI);
        state.bashOpacity = w * 0.56;
        state.bashScale = 0.88 + w * 0.24;
        state.bashProgress = (p - 0.22) / 0.26;
        state.targetSlashLight = w * 2.4;
        rig.bashTrailMesh.position.set(0.0, 1.24, 1.25);
        rig.slashLight.color.setHex(0x0284c7);
      } else if (p > 0.48 && p < 0.88) {
        const w = Math.sin(((p - 0.48) / 0.40) * Math.PI);
        state.slashOpacity = w * 0.58;
        state.slashScale = 1.12 + w * 0.2;
        state.slashProgress = smoothEnvelope((p - 0.48) / 0.40);
        state.leftSlashOpacity = w * 0.54;
        state.leftSlashScale = 1.08 + w * 0.18;
        state.leftSlashProgress = state.slashProgress;
        state.targetSlashLight = w * 2.8;
        if (rig.slashTrailMesh.geometry !== slashCrescentGeo) {
          rig.slashTrailMesh.geometry = slashCrescentGeo;
        }
        rig.slashTrailMesh.position.set(0.16, 1.36, 0.48);
        rig.slashTrailMesh.rotation.set(0, Math.PI * 0.5, -0.32);
        if (rig.leftSlashTrailMesh.geometry !== slashCrescentGeo) {
          rig.leftSlashTrailMesh.geometry = slashCrescentGeo;
        }
        rig.leftSlashTrailMesh.position.set(-0.16, 1.36, 0.48);
        rig.leftSlashTrailMesh.rotation.set(0, Math.PI * 0.5, 0.32);
        rig.slashLight.color.setHex(0x0369a1);
      }

      if (state.skillBeatsFired === 0 && p >= 0.26) {
        state.skillBeatsFired = 1;
        emitBeat('thrust');
      }
      if (state.skillBeatsFired === 1 && p >= 0.52) {
        state.skillBeatsFired = 2;
        emitBeat('uppercut');
      }
    } else if (state.skillSlot === 2) {
      // Hurl spinning lightning phantom blade while keeping physical dual swords drawn
      const throwEase = p < 0.28 ? smoothEnvelope(p / 0.28) : 1 - smoothEnvelope(Math.max(0, (p - 0.28) / 0.18));
      const holdReach =
        p >= 0.22 && p < 0.84
          ? smoothEnvelope((p - 0.22) / 0.14) * (1 - smoothEnvelope(Math.max(0, (p - 0.72) / 0.14)))
          : 0;
      const yankPull = p >= 0.62 && p < 0.88 ? Math.sin(((p - 0.62) / 0.26) * Math.PI) : 0;

      state.pelvisYaw = -0.35 * throwEase + 0.22 * holdReach;
      state.spineTwistY = -0.48 * throwEase + 0.36 * holdReach - 0.26 * yankPull;
      state.spineLeanX = 0.14 * holdReach - 0.18 * yankPull;

      state.leftHipX = -0.36;
      state.leftKneeSwing = 0.62;
      state.rightHipX = 0.22;
      state.rightKneeSwing = 0.38;

      state.leftShoulderX = -1.42 * (throwEase + holdReach) + 0.32 * yankPull;
      state.leftShoulderZ = -0.78 * (1 - holdReach) - 0.12 * holdReach;
      state.leftShoulderY = 0.52 * throwEase + 0.12 * holdReach;
      state.leftElbowX = -0.18 * holdReach - 0.65 * yankPull;
      state.leftWristX = -0.22 * holdReach;

      state.rightShoulderX = -0.32;
      state.rightShoulderZ = 0.18;
      state.rightElbowX = -0.78;
      state.targetSlashLight = holdReach * 2.2;
      rig.slashLight.color.setHex(0x0284c7);

      if (state.skillBeatsFired === 0 && p >= 0.22) {
        state.skillBeatsFired = 1;
        getLeftHandWorldPos(_tmpVec);
        emitBeat('shield_throw', 0, _tmpVec);
      }
    } else if (state.skillSlot === 3) {
      // Raise both swords skyward then slam dual shockwave into the earth
      const raiseW = p < 0.45 ? smoothEnvelope(p / 0.24) : 1 - smoothEnvelope(Math.max(0, (p - 0.45) / 0.14));
      const slamW =
        p >= 0.44
          ? smoothEnvelope((p - 0.44) / 0.16) * (1 - smoothEnvelope(Math.max(0, (p - 0.78) / 0.22)))
          : 0;

      state.leftHipX = -0.36 * (raiseW + slamW * 1.4);
      state.rightHipX = 0.22 * slamW;
      state.leftKneeSwing = 0.46 + 0.56 * slamW;
      state.rightKneeSwing = 0.38 + 0.38 * slamW;
      state.spineLeanX = -0.22 * raiseW + 0.38 * slamW;
      state.spineTwistY = 0.22 * raiseW - 0.28 * slamW;

      state.leftShoulderX = -2.42 * raiseW - 0.42 * slamW;
      state.leftShoulderZ = -0.35 * raiseW - 0.18 * slamW;
      state.leftShoulderY = 0.25 * raiseW;
      state.leftElbowX = -0.32 * raiseW - 0.82 * slamW;

      state.rightShoulderX = -2.42 * raiseW - 0.42 * slamW;
      state.rightShoulderZ = 0.35 * raiseW + 0.18 * slamW;
      state.rightShoulderY = -0.25 * raiseW;
      state.rightElbowX = -0.32 * raiseW - 0.82 * slamW;

      state.targetSlashLight = Math.max(raiseW * 1.6, slamW * 3.0);
      rig.slashLight.color.setHex(0x0369a1);

      if (state.skillBeatsFired === 0 && p >= 0.08) {
        state.skillBeatsFired = 1;
        getLeftHandWorldPos(_tmpVec);
        emitBeat('shield_raise', 0, _tmpVec);
      }
      if (state.skillBeatsFired === 1 && p >= 0.48) {
        state.skillBeatsFired = 2;
        emitBeat('shield_slam');
      }
    } else {
      const s1 = p < 0.32 ? Math.sin((p / 0.32) * Math.PI) : 0;
      const s2 = p >= 0.30 && p < 0.62 ? Math.sin(((p - 0.30) / 0.32) * Math.PI) : 0;
      const thrustW =
        p >= 0.60
          ? smoothEnvelope((p - 0.60) / 0.16) * (1 - smoothEnvelope(Math.max(0, (p - 0.84) / 0.16)))
          : 0;
      state.targetCombatForwardSpeed = 0;

      state.leftHipX = -0.45 * (s1 + s2 + thrustW);
      state.rightHipX = 0.28 * (s1 + s2 + thrustW);
      state.leftKneeSwing = 0.72;
      state.rightKneeSwing = 0.42;
      state.spineTwistY = 0.65 * s1 - 0.68 * s2 - 0.28 * thrustW;
      state.spineLeanX = 0.22 * (s1 + s2) + 0.36 * thrustW;

      if (p < 0.32) {
        state.rightShoulderX = -1.35 * s1 - 0.45;
        state.rightShoulderZ = 0.88 * (1 - s1) - 0.35 * s1;
        state.rightShoulderY = -0.68 + 1.32 * s1;
        state.rightElbowX = -0.32;
        state.leftShoulderX = -0.48;
        state.leftShoulderZ = -0.22;
        state.leftElbowX = -0.88;
      } else if (p < 0.62) {
        state.leftShoulderX = -1.35 * s2 - 0.45;
        state.leftShoulderZ = -0.88 * (1 - s2) + 0.35 * s2;
        state.leftShoulderY = 0.68 - 1.32 * s2;
        state.leftElbowX = -0.32;
        state.rightShoulderX = -0.48;
        state.rightShoulderZ = 0.22;
        state.rightElbowX = -0.88;
      } else {
        state.rightShoulderX = -1.52 * thrustW;
        state.rightShoulderZ = 0.12;
        state.rightElbowX = -0.08;
        state.rightWristX = -0.22 * thrustW;
        state.leftShoulderX = -1.50 * thrustW;
        state.leftShoulderZ = -0.12;
        state.leftElbowX = -0.08;
        state.leftWristX = -0.22 * thrustW;
      }

      if (p > 0.08 && p < 0.58) {
        const wave = s1 > 0 ? s1 : s2;
        if (s1 > 0) {
          state.slashOpacity = wave * 0.58;
          state.slashScale = 1.38 + wave * 0.28;
          state.slashProgress = p / 0.32;
          if (rig.slashTrailMesh.geometry !== slashCrescentGeo) {
            rig.slashTrailMesh.geometry = slashCrescentGeo;
          }
          rig.slashTrailMesh.position.set(0, 1.28, 0.42);
          rig.slashTrailMesh.rotation.set(Math.PI * 0.46, -0.45, 0.2);
        } else {
          state.leftSlashOpacity = wave * 0.58;
          state.leftSlashScale = 1.38 + wave * 0.28;
          state.leftSlashProgress = (p - 0.30) / 0.32;
          if (rig.leftSlashTrailMesh.geometry !== slashCrescentGeo) {
            rig.leftSlashTrailMesh.geometry = slashCrescentGeo;
          }
          rig.leftSlashTrailMesh.position.set(0, 1.28, 0.42);
          rig.leftSlashTrailMesh.rotation.set(Math.PI * 0.46, 0.45, -0.2);
        }
        state.targetSlashLight = wave * 2.8;
        rig.slashLight.color.setHex(0x0369a1);
      } else if (p >= 0.62 && p <= 0.94) {
        const bw = Math.sin(((p - 0.62) / 0.32) * Math.PI);
        state.bashOpacity = bw * 0.58;
        state.bashScale = 1.02 + bw * 0.28;
        state.bashProgress = (p - 0.62) / 0.32;
        state.targetSlashLight = bw * 3.0;
        rig.bashTrailMesh.position.set(0.0, 1.24, 1.28);
        rig.slashLight.color.setHex(0x0284c7);
      }

      if (state.skillBeatsFired === 0 && p >= 0.16) {
        state.skillBeatsFired = 1;
        emitBeat('slash1', 1);
      }
      if (state.skillBeatsFired === 1 && p >= 0.44) {
        state.skillBeatsFired = 2;
        emitBeat('slash2', 2);
      }
      if (state.skillBeatsFired === 2 && p >= 0.72) {
        state.skillBeatsFired = 3;
        emitBeat('thrust_wave', 3);
      }
    }
  } else if (state.skillKit === 'normal_bow') {
    const evaluateBowPreset = (preset: string): boolean => {
      const nockWorldOrigin = (out: THREE.Vector3) => {
        group.updateMatrixWorld(true);
        rig.nockedArrow.updateMatrixWorld(true);
        out.set(0, 0, 0.38).applyMatrix4(rig.nockedArrow.matrixWorld);
        return out;
      };

      if (preset === 'bow_emerald_quick') {
        const holdAim = p < 0.72 ? smoothEnvelope(p / 0.16) : 1 - smoothEnvelope((p - 0.72) / 0.28);
        const hop = p >= 0.38 && p < 0.78 ? Math.sin(((p - 0.38) / 0.40) * Math.PI) : 0;
        state.bowDrawAmount = p < 0.38 ? smoothEnvelope(p / 0.32) : Math.max(0, 1 - (p - 0.38) / 0.10);
        state.bowIkTarget = holdAim;
        state.bowRecoilFollow = hop;
        state.targetCombatForwardSpeed = 0;
        state.leftHipX = -0.32 * holdAim;
        state.rightHipX = 0.22 * holdAim;
        state.leftKneeSwing = 0.54 * holdAim;
        state.rightKneeSwing = 0.42 * holdAim;
        state.pelvisYaw = 0.24 * holdAim;
        state.spineTwistY = 0.38 * holdAim;
        state.spineLeanX = -0.14 * hop;
        state.bowHeadYawOverride = -(state.pelvisYaw + state.spineTwistY);
        state.leftShoulderX = -1.48 * holdAim - state.bowAimPitch * holdAim;
        state.leftShoulderZ = -0.94 * holdAim;
        state.leftShoulderY = 0.14 * holdAim;
        state.leftElbowX = -0.14 * holdAim;
        state.leftWristX = -0.04 * holdAim;
        state.leftWristY = 0;
        state.targetSlashLight = holdAim * 4.4;
        rig.slashLight.color.setHex(0x059669);
        if (state.skillBeatsFired === 0 && p >= 0.38) {
          state.skillBeatsFired = 1;
          emitBeat('bow_quick', 0, nockWorldOrigin(_tmpVec));
        }
        return true;
      }

      if (preset === 'bow_wind_volley') {
        const holdAim = p < 0.86 ? smoothEnvelope(p / 0.14) : 1 - smoothEnvelope((p - 0.86) / 0.14);
        const localCycle = (p * 3) % 1;
        state.bowDrawAmount =
          p < 0.80
            ? localCycle < 0.56
              ? smoothEnvelope(localCycle / 0.56)
              : Math.max(0, 1 - (localCycle - 0.56) / 0.18)
            : 0;
        state.bowIkTarget = holdAim;
        state.bowRecoilFollow = p < 0.82 && localCycle >= 0.56 ? Math.sin(((localCycle - 0.56) / 0.44) * Math.PI) * 0.6 : 0;
        state.leftHipX = -0.46 * holdAim;
        state.rightHipX = 0.28 * holdAim;
        state.leftKneeSwing = 0.68 * holdAim;
        state.rightKneeSwing = 0.44 * holdAim;
        state.pelvisYaw = 0.26 * holdAim;
        state.spineTwistY = 0.40 * holdAim;
        state.spineLeanX = 0.08 * holdAim;
        state.bowHeadYawOverride = -(state.pelvisYaw + state.spineTwistY);
        state.leftShoulderX = -1.52 * holdAim - state.bowAimPitch * holdAim;
        state.leftShoulderZ = -0.92 * holdAim;
        state.leftShoulderY = 0.16 * holdAim;
        state.leftElbowX = -0.14 * holdAim;
        state.leftWristX = -0.04 * holdAim;
        state.leftWristY = 0;
        state.targetSlashLight = holdAim * 4.8;
        rig.slashLight.color.setHex(0x0284c7);
        const marks = [0.22, 0.48, 0.74];
        if (state.skillBeatsFired < marks.length && p >= marks[state.skillBeatsFired]) {
          const idx = state.skillBeatsFired++;
          emitBeat('bow_volley', idx, nockWorldOrigin(_tmpVec));
        }
        return true;
      }

      if (preset === 'bow_twin_pierce') {
        const coil = p < 0.36 ? smoothEnvelope(p / 0.30) : 1 - smoothEnvelope(Math.max(0, (p - 0.36) / 0.18));
        const holdAim = p < 0.80 ? smoothEnvelope(p / 0.18) : 1 - smoothEnvelope((p - 0.80) / 0.20);
        const snap = p >= 0.42 && p < 0.78 ? Math.sin(((p - 0.42) / 0.36) * Math.PI) : 0;
        state.bowDrawAmount = p < 0.44 ? smoothEnvelope(p / 0.38) : Math.max(0, 1 - (p - 0.44) / 0.10);
        state.bowIkTarget = holdAim;
        state.bowRecoilFollow = snap * 0.9;
        state.pelvisYaw = 0.26 * holdAim + 0.10 * coil;
        state.spineTwistY = 0.40 * holdAim + 0.08 * coil;
        state.spineLeanX = 0.10 * coil - 0.14 * snap;
        state.leftHipX = -0.44 * holdAim;
        state.rightHipX = 0.28 * holdAim;
        state.leftKneeSwing = 0.72 * holdAim;
        state.rightKneeSwing = 0.46 * holdAim;
        state.bowHeadYawOverride = -(state.pelvisYaw + state.spineTwistY);
        state.leftShoulderX = -1.50 * holdAim - state.bowAimPitch * holdAim;
        state.leftShoulderZ = -0.96 * holdAim;
        state.leftShoulderY = 0.16 * holdAim;
        state.leftElbowX = -0.14 * holdAim;
        state.leftWristX = -0.04 * holdAim;
        state.leftWristY = 0;
        state.targetSlashLight = holdAim * 5.2;
        rig.slashLight.color.setHex(0x0369a1);
        if (state.skillBeatsFired === 0 && p >= 0.44) {
          state.skillBeatsFired = 1;
          emitBeat('bow_pierce', 0, nockWorldOrigin(_tmpVec));
        }
        return true;
      }

      if (preset === 'bow_gale_tornado') {
        const spinT = p < 0.44 ? smoothEnvelope(p / 0.44) : 1;
        state.spinYawAdditive = -Math.PI * 2 * spinT;
        const holdAim = p < 0.84 ? smoothEnvelope(p / 0.16) : 1 - smoothEnvelope((p - 0.84) / 0.16);
        const leanBack = p >= 0.34 && p < 0.56 ? smoothEnvelope((p - 0.34) / 0.20) : p >= 0.56 ? Math.max(0, 1 - (p - 0.56) / 0.18) : 0;
        state.bowDrawAmount = p < 0.48 ? smoothEnvelope(p / 0.42) : Math.max(0, 1 - (p - 0.48) / 0.10);
        state.bowIkTarget = holdAim;
        state.bowRecoilFollow = p >= 0.48 && p < 0.82 ? Math.sin(((p - 0.48) / 0.34) * Math.PI) : 0;
        state.pelvisYaw = 0.24 * holdAim;
        state.spineTwistY = 0.38 * holdAim;
        state.spineLeanX = -0.22 * leanBack;
        state.leftHipX = -0.38 * holdAim;
        state.rightHipX = 0.24 * holdAim;
        state.leftKneeSwing = 0.62 * holdAim;
        state.rightKneeSwing = 0.48 * holdAim;
        state.bowHeadYawOverride = -(state.pelvisYaw + state.spineTwistY);
        state.leftShoulderX = -1.52 * holdAim - state.bowAimPitch * holdAim;
        state.leftShoulderZ = -0.95 * holdAim;
        state.leftShoulderY = 0.14 * holdAim;
        state.leftElbowX = -0.14 * holdAim;
        state.leftWristX = -0.04 * holdAim;
        state.leftWristY = 0;
        state.targetSlashLight = holdAim * 5.6;
        rig.slashLight.color.setHex(0x0f766e);
        if (state.skillBeatsFired === 0 && p >= 0.48) {
          state.skillBeatsFired = 1;
          emitBeat('bow_tornado', 0, nockWorldOrigin(_tmpVec));
        }
        return true;
      }

      if (preset === 'bow_multi_rain') {
        const holdAim = p < 0.86 ? smoothEnvelope(p / 0.16) : 1 - smoothEnvelope((p - 0.86) / 0.14);
        const localCycle = (p * 3) % 1;
        state.bowDrawAmount =
          p < 0.78
            ? localCycle < 0.58
              ? smoothEnvelope(localCycle / 0.58)
              : Math.max(0, 1 - (localCycle - 0.58) / 0.18)
            : 0;
        state.bowIkTarget = holdAim;
        state.pelvisYaw = 0.24 * holdAim;
        state.spineTwistY = 0.38 * holdAim;
        state.spineLeanX = -0.26 * holdAim;
        state.bowHeadYawOverride = -(state.pelvisYaw + state.spineTwistY);
        state.bowHeadPitchOverride = -0.76 * holdAim;
        state.leftShoulderX = -2.30 * holdAim;
        state.leftShoulderZ = -0.82 * holdAim;
        state.leftShoulderY = 0.14 * holdAim;
        state.leftElbowX = -0.14 * holdAim;
        state.leftWristX = -0.04 * holdAim;
        state.leftWristY = 0;
        state.targetSlashLight = holdAim * 5.4;
        rig.slashLight.color.setHex(0x0284c7);
        const shotMarks = [0.22, 0.48, 0.74];
        if (state.skillBeatsFired < shotMarks.length && p >= shotMarks[state.skillBeatsFired]) {
          const idx = state.skillBeatsFired++;
          emitBeat('bow_rain', idx, nockWorldOrigin(_tmpVec), new THREE.Vector3(0, 1, 0.16));
        }
        return true;
      }

      if (preset === 'bow_golden_lightning') {
        const holdAim = p < 0.84 ? smoothEnvelope(p / 0.18) : 1 - smoothEnvelope((p - 0.84) / 0.16);
        const charge = p < 0.52 ? smoothEnvelope(p / 0.46) : Math.max(0, 1 - (p - 0.52) / 0.14);
        const snap = p >= 0.52 && p < 0.84 ? Math.sin(((p - 0.52) / 0.32) * Math.PI) : 0;
        state.bowDrawAmount = p < 0.52 ? smoothEnvelope(p / 0.44) : Math.max(0, 1 - (p - 0.52) / 0.10);
        state.bowIkTarget = holdAim;
        state.bowRecoilFollow = snap * 1.1;
        state.transformAuraBoost = 0.55 * charge + 0.9 * snap;
        state.leftHipX = -0.50 * holdAim;
        state.rightHipX = 0.34 * holdAim;
        state.leftKneeSwing = 0.78 * holdAim;
        state.rightKneeSwing = 0.58 * holdAim;
        state.pelvisYaw = 0.24 * holdAim;
        state.spineTwistY = 0.40 * holdAim;
        state.spineLeanX = 0.12 * charge - 0.18 * snap;
        state.bowHeadYawOverride = -(state.pelvisYaw + state.spineTwistY);
        state.leftShoulderX = -1.52 * holdAim - state.bowAimPitch * holdAim;
        state.leftShoulderZ = -0.96 * holdAim;
        state.leftShoulderY = 0.16 * holdAim;
        state.leftElbowX = -0.14 * holdAim;
        state.leftWristX = -0.04 * holdAim;
        state.leftWristY = 0;
        state.targetSlashLight = holdAim * 6.0;
        rig.slashLight.color.setHex(0xd97706);
        if (state.skillBeatsFired === 0 && p >= 0.16) {
          state.skillBeatsFired = 1;
          emitBeat('bow_lightning_charge', 0, nockWorldOrigin(_tmpVec));
        }
        if (state.skillBeatsFired === 1 && p >= 0.52) {
          state.skillBeatsFired = 2;
          emitBeat('bow_lightning', 1, nockWorldOrigin(_tmpVec));
        }
        return true;
      }

      if (preset === 'bow_starlight_burst') {
        const holdAim = p < 0.84 ? smoothEnvelope(p / 0.18) : 1 - smoothEnvelope((p - 0.84) / 0.16);
        const snap = p >= 0.48 && p < 0.84 ? Math.sin(((p - 0.48) / 0.36) * Math.PI) : 0;
        state.bowDrawAmount = p < 0.48 ? smoothEnvelope(p / 0.40) : Math.max(0, 1 - (p - 0.48) / 0.10);
        state.bowIkTarget = holdAim;
        state.bowRecoilFollow = snap;
        state.transformAuraBoost = 0.7 * holdAim;
        state.wingBurstSpread = 0.45 * snap;
        state.leftHipX = -0.30 * holdAim;
        state.rightHipX = 0.24 * holdAim;
        state.leftKneeSwing = 0.50 * holdAim;
        state.rightKneeSwing = 0.40 * holdAim;
        state.pelvisYaw = 0.24 * holdAim;
        state.spineTwistY = 0.38 * holdAim;
        state.spineLeanX = -0.10 * holdAim;
        state.bowHeadYawOverride = -(state.pelvisYaw + state.spineTwistY);
        state.leftShoulderX = -1.60 * holdAim - state.bowAimPitch * holdAim;
        state.leftShoulderZ = -0.94 * holdAim;
        state.leftShoulderY = 0.14 * holdAim;
        state.leftElbowX = -0.14 * holdAim;
        state.leftWristX = -0.04 * holdAim;
        state.leftWristY = 0;
        state.targetSlashLight = holdAim * 6.2;
        rig.slashLight.color.setHex(0x0284c7);
        if (state.skillBeatsFired === 0 && p >= 0.48) {
          state.skillBeatsFired = 1;
          emitBeat('bow_starlight', 0, nockWorldOrigin(_tmpVec));
        }
        return true;
      }

      if (preset === 'bow_phoenix_strike') {
        const flipT = Math.min(1, p / 0.40);
        const holdAim =
          p >= 0.28 && p < 0.88
            ? smoothEnvelope((p - 0.28) / 0.16) * (1 - smoothEnvelope(Math.max(0, (p - 0.74) / 0.14)))
            : 0;
        const recoil = p >= 0.50 && p < 0.78 ? Math.sin(((p - 0.50) / 0.28) * Math.PI) : 0;
        state.pelvisPitchFlip = Math.PI * 2 * smoothEnvelope(flipT);
        state.bowDrawAmount = p >= 0.26 && p < 0.52 ? smoothEnvelope((p - 0.26) / 0.22) : Math.max(0, 1 - (p - 0.52) / 0.08);
        state.bowIkTarget = holdAim;
        state.bowRecoilFollow = recoil;
        state.wingBurstSpread = p >= 0.26 ? Math.sin(Math.min(1, (p - 0.26) / 0.64) * Math.PI) * 1.05 : 0;
        state.transformAuraBoost = 0.85 * holdAim;
        const airEase = smoothEnvelope(Math.min(1, p / 0.20));
        state.leftHipX = THREE.MathUtils.lerp(-0.76, -0.58 - recoil * 0.1, airEase * (1 - flipT * 0.25));
        state.rightHipX = THREE.MathUtils.lerp(-0.56, 0.24 + recoil * 0.14, smoothEnvelope(Math.max(0, (p - 0.34) / 0.24)));
        state.leftKneeSwing = THREE.MathUtils.lerp(1.34, 1.12, smoothEnvelope(Math.max(0, (p - 0.34) / 0.24)));
        state.rightKneeSwing = THREE.MathUtils.lerp(1.16, 0.58, smoothEnvelope(Math.max(0, (p - 0.34) / 0.24)));
        state.pelvisYaw = 0.14 * holdAim;
        state.spineTwistY = 0.68 * holdAim;
        state.spineLeanX = 0.14 * holdAim - 0.06 * recoil;
        state.bowHeadYawOverride = -(state.pelvisYaw + state.spineTwistY);
        state.bowHeadPitchOverride = 0.26 * holdAim;
        state.leftShoulderX = -1.24 * holdAim - 0.52 * (1 - holdAim);
        state.leftShoulderZ = -0.94 * holdAim;
        state.leftShoulderY = 0.14 * holdAim;
        state.leftElbowX = -0.16;
        state.leftWristX = 0.126 * holdAim;
        state.leftWristY = -0.162 * holdAim;
        state.targetSlashLight = 5.4;
        rig.slashLight.color.setHex(0xb45309);
        if (state.skillBeatsFired === 0 && p >= 0.50) {
          state.skillBeatsFired = 1;
          emitBeat('bow_phoenix', 0, nockWorldOrigin(_tmpVec));
        }
        return true;
      }

      if (preset === 'bow_apocalypse_storm') {
        const hoverW = p < 0.16 ? smoothEnvelope(p / 0.16) : p > 0.86 ? 1 - smoothEnvelope((p - 0.86) / 0.14) : 1;
        const spinT = smoothEnvelope(THREE.MathUtils.clamp((p - 0.10) / 0.78, 0, 1));
        state.spinYawAdditive = -Math.PI * 4 * spinT;
        state.wingBurstSpread = hoverW * 1.38;
        state.transformAuraBoost = hoverW * 1.55;
        state.customPelvisYOverride = 0.96 + hoverW * 0.46;
        const localCycle = (p * 3) % 1;
        state.bowDrawAmount = p < 0.84 ? Math.max(0.4, smoothEnvelope(localCycle / 0.65)) : 0;
        state.bowIkTarget = hoverW;
        state.leftHipX = -0.24 * hoverW;
        state.rightHipX = 0.18 * hoverW;
        state.leftKneeSwing = 0.38 * hoverW;
        state.rightKneeSwing = 0.32 * hoverW;
        state.pelvisYaw = 0.14 * hoverW;
        state.spineTwistY = 0.68 * hoverW;
        state.spineLeanX = -0.14 * hoverW;
        state.bowHeadYawOverride = -(state.pelvisYaw + state.spineTwistY);
        state.leftShoulderX = -1.72 * hoverW - state.bowAimPitch * 0.5 * hoverW;
        state.leftShoulderZ = -0.94 * hoverW;
        state.leftElbowX = -0.16 * hoverW;
        state.leftWristX = 0.126 * hoverW;
        state.leftWristY = -0.162 * hoverW;
        state.targetSlashLight = hoverW * 6.8;
        rig.slashLight.color.setHex(0xb45309);
        const marks = [0.28, 0.54, 0.78];
        if (state.skillBeatsFired < marks.length && p >= marks[state.skillBeatsFired]) {
          const idx = state.skillBeatsFired++;
          emitBeat('bow_apocalypse', idx, nockWorldOrigin(_tmpVec));
        }
        return true;
      }

      return false;
    };

    if (state.posePreset && evaluateBowPreset(state.posePreset)) {
      if (p >= 1) {
        state.skillFinished = true;
        state.shieldHiddenForThrow = false;
        state.refreshVisibilityNeeded = true;
      }
      return;
    }

    if (state.skillSlot === 1) {
      const holdAim = p < 0.76 ? smoothEnvelope(p / 0.2) : 1 - smoothEnvelope((p - 0.76) / 0.24);
      state.bowDrawAmount = p < 0.44 ? smoothEnvelope(p / 0.38) : Math.max(0, 1 - (p - 0.44) / 0.12);
      state.bowIkTarget = holdAim;
      state.bowRecoilFollow = p >= 0.44 && p < 0.74 ? Math.sin(((p - 0.44) / 0.3) * Math.PI) : 0;

      state.leftHipX = -0.34 * holdAim;
      state.rightHipX = 0.2 * holdAim;
      state.leftKneeSwing = 0.56 * holdAim;
      state.rightKneeSwing = 0.44 * holdAim;
      state.pelvisYaw = 0.14 * holdAim;
      state.spineTwistY = 0.68 * holdAim;
      state.bowHeadYawOverride = -(state.pelvisYaw + state.spineTwistY);
      state.leftShoulderX = -1.58 * holdAim - state.bowAimPitch * holdAim;
      state.leftShoulderZ = -0.95 * holdAim;
      state.leftShoulderY = 0.14 * holdAim;
      state.leftElbowX = -0.16 * holdAim;
      state.leftWristX = 0.126 * holdAim;
      state.leftWristY = -0.162 * holdAim;
      state.targetSlashLight = holdAim * 4.8;
      rig.slashLight.color.setHex(0x0284c7);

      if (state.skillBeatsFired === 0 && p >= 0.44) {
        state.skillBeatsFired = 1;
        group.updateMatrixWorld(true);
        rig.nockedArrow.updateMatrixWorld(true);
        _tmpVec.set(0, 0, 0.38).applyMatrix4(rig.nockedArrow.matrixWorld);
        emitBeat('triple_shot', 0, _tmpVec);
      }
    } else if (state.skillSlot === 2) {
      const holdAim = p < 0.86 ? smoothEnvelope(p / 0.16) : 1 - smoothEnvelope((p - 0.86) / 0.14);
      const localCycle = (p * 3) % 1;
      state.bowDrawAmount =
        p < 0.78
          ? localCycle < 0.58
            ? smoothEnvelope(localCycle / 0.58)
            : Math.max(0, 1 - (localCycle - 0.58) / 0.18)
          : 0;
      state.bowIkTarget = holdAim;
      state.pelvisYaw = 0.14 * holdAim;
      state.spineTwistY = 0.68 * holdAim;
      state.spineLeanX = -0.22 * holdAim;
      state.bowHeadYawOverride = -(state.pelvisYaw + state.spineTwistY);
      state.bowHeadPitchOverride = -0.75 * holdAim;
      state.leftShoulderX = -2.32 * holdAim;
      state.leftShoulderZ = -0.82 * holdAim;
      state.leftShoulderY = 0.14 * holdAim;
      state.leftElbowX = -0.16 * holdAim;
      state.leftWristX = 0.126 * holdAim;
      state.leftWristY = -0.162 * holdAim;
      state.targetSlashLight = holdAim * 5.0;
      rig.slashLight.color.setHex(0x0369a1);

      const shotMarks = [0.22, 0.48, 0.74];
      if (state.skillBeatsFired < shotMarks.length && p >= shotMarks[state.skillBeatsFired]) {
        const idx = state.skillBeatsFired;
        state.skillBeatsFired++;
        group.updateMatrixWorld(true);
        rig.nockedArrow.updateMatrixWorld(true);
        _tmpVec.set(0, 0, 0.38).applyMatrix4(rig.nockedArrow.matrixWorld);
        emitBeat('sky_shot', idx, _tmpVec, new THREE.Vector3(0, 1, 0.15));
      }
    } else if (state.skillSlot === 3) {
      const flipT = Math.min(1, p / 0.44);
      const flipEase = smoothEnvelope(flipT);
      state.pelvisPitchFlip = Math.PI * 2 * flipEase;
      const aimDown =
        p >= 0.30 && p < 0.86
          ? smoothEnvelope((p - 0.30) / 0.16) * (1 - smoothEnvelope(Math.max(0, (p - 0.72) / 0.14)))
          : 0;
      const recoil = p >= 0.50 && p < 0.76 ? Math.sin(((p - 0.50) / 0.26) * Math.PI) : 0;
      state.bowDrawAmount = p >= 0.28 && p < 0.52 ? smoothEnvelope((p - 0.28) / 0.20) : Math.max(0, 1 - (p - 0.52) / 0.08);
      state.bowIkTarget = aimDown;
      state.bowRecoilFollow = recoil;

      const openT = smoothEnvelope(Math.max(0, (p - 0.34) / 0.24));
      state.leftHipX = THREE.MathUtils.lerp(-0.78, -0.56, openT);
      state.rightHipX = THREE.MathUtils.lerp(-0.56, 0.22 + recoil * 0.14, openT);
      state.leftKneeSwing = THREE.MathUtils.lerp(1.36, 1.10, openT);
      state.rightKneeSwing = THREE.MathUtils.lerp(1.18, 0.56, openT);
      state.pelvisYaw = 0.14 * aimDown;
      state.spineTwistY = 0.68 * aimDown;
      state.spineLeanX = 0.14 * aimDown - 0.06 * recoil;
      state.bowHeadYawOverride = -(state.pelvisYaw + state.spineTwistY);
      state.bowHeadPitchOverride = 0.28 * aimDown;
      state.leftShoulderX = -1.14 * aimDown - 0.65 * (1 - aimDown);
      state.leftShoulderZ = -0.92 * aimDown;
      state.leftShoulderY = 0.14 * aimDown;
      state.leftElbowX = -0.16;
      state.leftWristX = 0.126 * aimDown;
      state.leftWristY = -0.162 * aimDown;
      state.targetSlashLight = 4.6;
      rig.slashLight.color.setHex(0x0284c7);

      if (state.skillBeatsFired === 0 && p >= 0.50) {
        state.skillBeatsFired = 1;
        emitBeat('somersault_ground_shot');
      }
    } else {
      const spinT = smoothEnvelope(THREE.MathUtils.clamp((p - 0.08) / 0.78, 0, 1));
      state.spinYawAdditive = -Math.PI * 4 * spinT;
      const holdAim = p < 0.86 ? smoothEnvelope(p / 0.14) : 1 - smoothEnvelope((p - 0.86) / 0.14);
      state.bowDrawAmount = 0.72 * holdAim;
      state.bowIkTarget = holdAim;

      state.leftHipX = -0.28 * holdAim;
      state.rightHipX = 0.22 * holdAim;
      state.leftKneeSwing = 0.52 * holdAim;
      state.rightKneeSwing = 0.48 * holdAim;
      state.pelvisYaw = 0.14 * holdAim;
      state.spineTwistY = 0.68 * holdAim;
      state.bowHeadYawOverride = -(state.pelvisYaw + state.spineTwistY);
      state.leftShoulderX = -1.58 * holdAim;
      state.leftShoulderZ = -0.95 * holdAim;
      state.leftElbowX = -0.16 * holdAim;
      state.leftWristX = 0.126 * holdAim;
      state.leftWristY = -0.162 * holdAim;
      state.targetSlashLight = holdAim * 5.8;
      rig.slashLight.color.setHex(0x0284c7);

      if (state.skillBeatsFired === 0 && p >= 0.28) {
        state.skillBeatsFired = 1;
        emitBeat('spin_radial', 0);
      }
      if (state.skillBeatsFired === 1 && p >= 0.62) {
        state.skillBeatsFired = 2;
        emitBeat('spin_radial', 1);
      }
    }
  } else if (state.skillKit === 'seraph_sword') {
    if (state.skillSlot === 1) {
      const gatherW = p < 0.48 ? smoothEnvelope(p / 0.24) : 1 - smoothEnvelope(Math.max(0, (p - 0.48) / 0.16));
      const spreadW =
        p >= 0.46
          ? smoothEnvelope((p - 0.46) / 0.18) * (1 - smoothEnvelope(Math.max(0, (p - 0.82) / 0.18)))
          : 0;
      state.wingBurstSpread = spreadW * 1.25;
      state.transformAuraBoost = 0.85 * gatherW + 1.35 * spreadW;

      state.leftHipX = -0.42 * gatherW - 0.62 * spreadW;
      state.rightHipX = -0.32 * gatherW + 0.26 * spreadW;
      state.leftKneeSwing = 0.78 * gatherW + 1.18 * spreadW;
      state.rightKneeSwing = 0.68 * gatherW + 0.34 * spreadW;
      state.spineLeanX = 0.18 * gatherW - 0.26 * spreadW;

      const twirlAng = p * Math.PI * 6;
      state.leftShoulderX = -2.25 * gatherW - 0.25 * spreadW;
      state.leftShoulderZ = -0.22 * gatherW - 1.42 * spreadW;
      state.leftShoulderY = 0.2 * gatherW - 0.35 * spreadW;
      state.leftElbowX = -0.35 * gatherW - 0.14 * spreadW;
      state.leftWristY = gatherW > 0.1 ? twirlAng : 0;

      state.rightShoulderX = -2.25 * gatherW - 0.25 * spreadW;
      state.rightShoulderZ = 0.22 * gatherW + 1.42 * spreadW;
      state.rightShoulderY = -0.2 * gatherW + 0.35 * spreadW;
      state.rightElbowX = -0.35 * gatherW - 0.14 * spreadW;
      state.rightWristY = gatherW > 0.1 ? -twirlAng : 0;

      state.targetSlashLight = gatherW * 1.8 + spreadW * 3.4;
      rig.slashLight.color.setHex(0x0284c7);

      if (state.skillBeatsFired === 0 && p >= 0.14) {
        state.skillBeatsFired = 1;
        getLeftHandWorldPos(_tmpVec);
        emitBeat('twirl_charge', 0, _tmpVec);
      }
      if (state.skillBeatsFired === 1 && p >= 0.52) {
        state.skillBeatsFired = 2;
        emitBeat('spread_burst');
      }
    } else if (state.skillSlot === 2) {
      const ls = p < 0.46 ? Math.sin((p / 0.46) * Math.PI) : 0;
      const rs = p >= 0.44 ? Math.sin(((p - 0.44) / 0.56) * Math.PI) : 0;
      state.targetCombatForwardSpeed = 0;

      state.leftHipX = -0.45 * (ls + rs);
      state.rightHipX = 0.3 * (ls + rs);
      state.leftKneeSwing = 0.72;
      state.rightKneeSwing = 0.45;
      state.spineTwistY = -0.72 * ls + 0.74 * rs;
      state.spineLeanX = 0.28 * (ls + rs);

      state.leftShoulderX = -1.38 * ls - 0.32;
      state.leftShoulderZ = -0.95 * (1 - ls) + 0.42 * ls;
      state.leftShoulderY = -0.65 + 1.45 * ls;
      state.leftElbowX = -0.25;

      state.rightShoulderX = -1.42 * rs - 0.32;
      state.rightShoulderZ = 0.95 * (1 - rs) - 0.42 * rs;
      state.rightShoulderY = 0.65 - 1.45 * rs;
      state.rightElbowX = -0.25;

      if (ls > 0.08) {
        state.leftSlashOpacity = ls * 0.62;
        state.leftSlashScale = 1.32 + ls * 0.24;
        state.leftSlashProgress = p / 0.46;
        if (rig.leftSlashTrailMesh.geometry !== slashCrescentGeo) {
          rig.leftSlashTrailMesh.geometry = slashCrescentGeo;
        }
        rig.leftSlashTrailMesh.position.set(0, 1.28, 0.40);
        rig.leftSlashTrailMesh.rotation.set(Math.PI * 0.46, 0.48, -0.22);
      }
      if (rs > 0.08) {
        state.slashOpacity = rs * 0.62;
        state.slashScale = 1.36 + rs * 0.26;
        state.slashProgress = (p - 0.44) / 0.56;
        if (rig.slashTrailMesh.geometry !== slashCrescentGeo) {
          rig.slashTrailMesh.geometry = slashCrescentGeo;
        }
        rig.slashTrailMesh.position.set(0, 1.28, 0.40);
        rig.slashTrailMesh.rotation.set(Math.PI * 0.46, -0.48, 0.22);
      }
      state.targetSlashLight = Math.max(ls, rs) * 3.0;
      rig.slashLight.color.setHex(0x0369a1);

      if (state.skillBeatsFired === 0 && p >= 0.22) {
        state.skillBeatsFired = 1;
        emitBeat('left_slash');
      }
      if (state.skillBeatsFired === 1 && p >= 0.66) {
        state.skillBeatsFired = 2;
        emitBeat('right_slash');
      }
    } else if (state.skillSlot === 3) {
      if (p < 0.28) {
        const ls = Math.sin((p / 0.28) * Math.PI);
        state.targetCombatForwardSpeed = 0;
        state.spineTwistY = -0.68 * ls;
        state.leftShoulderX = -1.38 * ls;
        state.leftShoulderZ = -0.78 + 1.15 * ls;
        state.leftElbowX = -0.25;
        state.leftSlashOpacity = ls * 0.58;
        state.leftSlashScale = 1.28;
        state.leftSlashProgress = p / 0.28;
        if (state.skillBeatsFired === 0 && p >= 0.14) {
          state.skillBeatsFired = 1;
          emitBeat('left_cleave');
        }
      } else {
        if (state.skillBeatsFired === 1) {
          state.skillBeatsFired = 2;
          state.pendingSkillJumpVel = 11.2;
          emitBeat('dual_plunge_jump');
        }
        const airT = THREE.MathUtils.clamp((p - 0.28) / 0.46, 0, 1);
        const flipEase = smoothEnvelope(airT);
        const diveEase = smoothEnvelope(THREE.MathUtils.clamp((p - 0.56) / 0.22, 0, 1));
        state.pelvisPitchFlip = Math.PI * 2 * flipEase;
        state.targetCombatForwardSpeed = 0;

        state.leftHipX = THREE.MathUtils.lerp(-1.2, -0.78, diveEase);
        state.rightHipX = THREE.MathUtils.lerp(-1.1, 0.32, diveEase);
        state.leftKneeSwing = THREE.MathUtils.lerp(1.88, 1.45, diveEase);
        state.rightKneeSwing = THREE.MathUtils.lerp(1.82, 1.45, diveEase);
        state.spineLeanX = 0.45;

        state.leftShoulderX = THREE.MathUtils.lerp(-1.85, -1.04, diveEase);
        state.leftShoulderZ = -0.14;
        state.leftElbowX = THREE.MathUtils.lerp(-1.2, -0.12, diveEase);
        state.leftWristX = THREE.MathUtils.lerp(-0.32, 0.72, diveEase);

        state.rightShoulderX = THREE.MathUtils.lerp(-1.85, -1.04, diveEase);
        state.rightShoulderZ = 0.14;
        state.rightElbowX = THREE.MathUtils.lerp(-1.2, -0.12, diveEase);
        state.rightWristX = THREE.MathUtils.lerp(-0.32, 0.72, diveEase);
        if (p >= 0.78) {
          state.customPelvisYOverride = 0.56;
        }
        state.targetSlashLight = 3.0;
        rig.slashLight.color.setHex(0x0284c7);

        if (state.skillBeatsFired === 2 && p >= 0.80) {
          state.skillBeatsFired = 3;
          emitBeat('dual_plunge_slam');
        }
      }
    } else {
      if (p < 0.66) {
        const sub = (p / 0.66) * 5;
        const idx = Math.min(4, Math.floor(sub));
        const lt = sub - idx;
        const wave = Math.sin(lt * Math.PI);
        const isLeft = idx % 2 === 1;
        state.targetCombatForwardSpeed = 0;
        state.spineTwistY = (isLeft ? -0.78 : 0.78) * wave;
        state.spineLeanX = 0.34 * wave;
        state.leftShoulderX = isLeft ? -1.45 * wave - 0.3 : -0.45;
        state.leftShoulderZ = isLeft ? -0.9 + 1.35 * wave : -0.18;
        state.rightShoulderX = !isLeft ? -1.45 * wave - 0.3 : -0.45;
        state.rightShoulderZ = !isLeft ? 0.9 - 1.35 * wave : 0.18;
        state.leftElbowX = -0.22;
        state.rightElbowX = -0.22;

        if (isLeft) {
          state.leftSlashOpacity = wave * 0.60;
          state.leftSlashScale = 1.28;
          state.leftSlashProgress = lt;
          if (rig.leftSlashTrailMesh.geometry !== slashCrescentGeo) {
            rig.leftSlashTrailMesh.geometry = slashCrescentGeo;
          }
          rig.leftSlashTrailMesh.position.set(0, 1.28, 0.38);
          rig.leftSlashTrailMesh.rotation.set(Math.PI * 0.45, 0.52, -0.24);
        } else {
          state.slashOpacity = wave * 0.60;
          state.slashScale = 1.28;
          state.slashProgress = lt;
          if (rig.slashTrailMesh.geometry !== slashCrescentGeo) {
            rig.slashTrailMesh.geometry = slashCrescentGeo;
          }
          rig.slashTrailMesh.position.set(0, 1.28, 0.38);
          rig.slashTrailMesh.rotation.set(Math.PI * 0.45, -0.52, 0.24);
        }
        state.targetSlashLight = wave * 2.9;
        rig.slashLight.color.setHex(0x0369a1);

        const beatTimes = [0.08, 0.21, 0.34, 0.47, 0.60];
        while (state.skillBeatsFired < beatTimes.length && p >= beatTimes[state.skillBeatsFired]) {
          const bIdx = state.skillBeatsFired;
          state.skillBeatsFired++;
          emitBeat(bIdx === 4 ? 'god_sword' : 'light_slash', bIdx);
        }
      } else {
        const finW = smoothEnvelope((p - 0.66) / 0.16) * (1 - smoothEnvelope(Math.max(0, (p - 0.88) / 0.12)));
        state.wingBurstSpread = finW * 1.15;
        state.transformAuraBoost = finW * 1.4;
        state.leftShoulderX = -1.65 * finW;
        state.leftShoulderZ = -0.82 * finW;
        state.rightShoulderX = -1.65 * finW;
        state.rightShoulderZ = 0.82 * finW;
        state.spineLeanX = -0.18 * finW;
        state.targetSlashLight = finW * 3.8;
      }
    }
  } else if (state.skillKit === 'seraph_bow') {
    // seraph_bow
    if (state.skillSlot === 1) {
      const holdAim = p < 0.78 ? smoothEnvelope(p / 0.22) : 1 - smoothEnvelope((p - 0.78) / 0.22);
      state.bowDrawAmount = p < 0.46 ? smoothEnvelope(p / 0.40) : Math.max(0, 1 - (p - 0.46) / 0.1);
      state.bowIkTarget = holdAim;
      state.wingBurstSpread = p >= 0.42 ? Math.sin(((p - 0.42) / 0.58) * Math.PI) * 1.35 : 0;
      state.bowRecoilFollow = p >= 0.46 && p < 0.76 ? Math.sin(((p - 0.46) / 0.3) * Math.PI) : 0;

      state.pelvisYaw = 0.14 * holdAim;
      state.spineTwistY = 0.68 * holdAim;
      state.bowHeadYawOverride = -(state.pelvisYaw + state.spineTwistY);
      state.leftShoulderX = -1.58 * holdAim - state.bowAimPitch * holdAim;
      state.leftShoulderZ = -0.95 * holdAim;
      state.leftElbowX = -0.16 * holdAim;
      state.leftWristX = 0.126 * holdAim;
      state.leftWristY = -0.162 * holdAim;
      state.targetSlashLight = holdAim * 5.6;
      rig.slashLight.color.setHex(0x0284c7);

      if (state.skillBeatsFired === 0 && p >= 0.46) {
        state.skillBeatsFired = 1;
        group.updateMatrixWorld(true);
        rig.nockedArrow.updateMatrixWorld(true);
        _tmpVec.set(0, 0, 0.38).applyMatrix4(rig.nockedArrow.matrixWorld);
        emitBeat('wing_shot', 0, _tmpVec);
      }
    } else if (state.skillSlot === 2) {
      const holdAim = p < 0.74 ? smoothEnvelope(p / 0.18) : 1 - smoothEnvelope((p - 0.74) / 0.26);
      state.bowDrawAmount = p < 0.34 ? smoothEnvelope(p / 0.28) : 0;
      state.bowIkTarget = p < 0.56 ? holdAim : 0;
      state.pelvisYaw = 0.14 * holdAim;
      state.spineTwistY = 0.68 * holdAim;
      state.spineLeanX = -0.24 * holdAim;
      state.bowHeadYawOverride = -(state.pelvisYaw + state.spineTwistY);
      state.bowHeadPitchOverride = -0.78 * holdAim;
      state.leftShoulderX = -2.38 * holdAim;
      state.leftShoulderZ = -0.82 * holdAim;
      state.leftElbowX = -0.16 * holdAim;
      state.leftWristX = 0.126 * holdAim;
      state.leftWristY = -0.162 * holdAim;
      state.targetSlashLight = holdAim * 5.4;
      rig.slashLight.color.setHex(0x0369a1);

      if (state.skillBeatsFired === 0 && p >= 0.34) {
        state.skillBeatsFired = 1;
        group.updateMatrixWorld(true);
        rig.nockedArrow.updateMatrixWorld(true);
        _tmpVec.set(0, 0, 0.38).applyMatrix4(rig.nockedArrow.matrixWorld);
        emitBeat('sky_giant_shot', 0, _tmpVec, new THREE.Vector3(0, 1, 0.12));
      }
    } else if (state.skillSlot === 3) {
      state.bowIkTarget = 1.0;
      state.pelvisYaw = 0.14;
      state.spineTwistY = 0.68;
      state.bowHeadYawOverride = -(state.pelvisYaw + state.spineTwistY);
      state.leftShoulderX = -1.58 - state.bowAimPitch;
      state.leftShoulderZ = -0.95;
      state.leftElbowX = -0.16;
      state.leftWristX = 0.126;
      state.leftWristY = -0.162;
      state.targetSlashLight = 5.4;
      rig.slashLight.color.setHex(0x0284c7);

      if (p < 0.30) {
        state.bowDrawAmount = p < 0.18 ? smoothEnvelope(p / 0.18) : 0;
        if (state.skillBeatsFired === 0 && p >= 0.18) {
          state.skillBeatsFired = 1;
          group.updateMatrixWorld(true);
          rig.nockedArrow.updateMatrixWorld(true);
          _tmpVec.set(0, 0, 0.38).applyMatrix4(rig.nockedArrow.matrixWorld);
          emitBeat('step_shot', 1, _tmpVec);
        }
      } else if (p < 0.64) {
        const st = (p - 0.30) / 0.34;
        state.spinYawAdditive = -Math.PI * 2 * smoothEnvelope(st);
        state.bowDrawAmount = st < 0.58 ? smoothEnvelope(st / 0.58) : 0;
        if (state.skillBeatsFired === 1 && st >= 0.58) {
          state.skillBeatsFired = 2;
          group.updateMatrixWorld(true);
          rig.nockedArrow.updateMatrixWorld(true);
          _tmpVec.set(0, 0, 0.38).applyMatrix4(rig.nockedArrow.matrixWorld);
          emitBeat('step_shot', 2, _tmpVec);
        }
      } else {
        const bt = (p - 0.64) / 0.36;
        const hop = Math.sin(bt * Math.PI);
        state.targetCombatForwardSpeed = 0;
        state.spineLeanX = -0.22 * hop;
        state.leftHipX = -0.58 * hop;
        state.leftKneeSwing = 1.05 * hop;
        state.bowDrawAmount = bt < 0.55 ? smoothEnvelope(bt / 0.55) : 0;
        if (state.skillBeatsFired === 2 && bt >= 0.55) {
          state.skillBeatsFired = 3;
          group.updateMatrixWorld(true);
          rig.nockedArrow.updateMatrixWorld(true);
          _tmpVec.set(0, 0, 0.38).applyMatrix4(rig.nockedArrow.matrixWorld);
          emitBeat('step_shot', 3, _tmpVec);
        }
      }
    } else {
      const raiseW =
        p < 0.14 ? smoothEnvelope(p / 0.14) : p > 0.88 ? 1 - smoothEnvelope((p - 0.88) / 0.12) : 1;
      state.bowIkTarget = 0;
      state.bowDrawAmount = 0;
      state.wingBurstSpread = raiseW * 0.95;
      state.transformAuraBoost = raiseW * 1.45;
      state.targetSlashLight = raiseW * 6.8;
      rig.slashLight.color.setHex(0x0369a1);

      state.leftHipX = -0.18 * raiseW;
      state.rightHipX = 0.12 * raiseW;
      state.leftKneeSwing = 0.28 * raiseW;
      state.rightKneeSwing = 0.24 * raiseW;
      state.spineLeanX = -0.16 * raiseW;
      state.bowHeadPitchOverride = -0.35 * raiseW;

      state.leftShoulderX = -2.68 * raiseW;
      state.leftShoulderZ = -0.34 * raiseW;
      state.leftElbowX = -0.18 * raiseW;
      state.rightShoulderX = -2.58 * raiseW;
      state.rightShoulderZ = 0.36 * raiseW;
      state.rightElbowX = -0.24 * raiseW;

      if (state.skillBeatsFired === 0 && p >= 0.06) {
        state.skillBeatsFired = 1;
        emitBeat('cage_cast');
      }
    }
  } else if (state.skillKit === 'normal_orb') {
    const rightOrbWorldOrigin = (out: THREE.Vector3) => {
      group.updateMatrixWorld(true);
      rig.orbGroup.updateMatrixWorld(true);
      out.set(0, 0.84, 0.02).applyMatrix4(rig.orbGroup.matrixWorld);
      return out;
    };
    const preset = state.posePreset ?? `mage_slot_${state.skillSlot}`;
    state.targetCombatForwardSpeed = 0;

    if (preset === 'mage_arcane_bolt' || preset === 'mage_slot_1') {
      const wind = p < 0.28 ? smoothEnvelope(p / 0.28) : 1 - smoothEnvelope((p - 0.28) / 0.16);
      const cast = p >= 0.24 ? Math.sin(Math.min(1, (p - 0.24) / 0.60) * Math.PI) : 0;
      state.leftHipX = -0.26 * cast;
      state.rightHipX = 0.22 * cast;
      state.leftKneeSwing = 0.44 * cast;
      state.rightKneeSwing = 0.36 * cast;
      state.pelvisYaw = -0.22 * wind + 0.34 * cast;
      state.spineTwistY = -0.35 * wind + 0.56 * cast;
      state.spineLeanX = -0.10 * wind + 0.22 * cast;
      state.rightShoulderX = -0.68 * wind - 1.24 * cast;
      state.rightShoulderZ = 0.36 * wind + 0.18 * cast;
      state.rightShoulderY = -0.24 * wind + 0.20 * cast;
      state.rightElbowX = -1.04 * wind - 0.22 * cast;
      state.rightWristX = 0.78 * cast;
      state.leftShoulderX = -0.52;
      state.leftShoulderZ = -0.24;
      state.leftElbowX = -0.75;
      state.targetSlashLight = (wind * 0.4 + cast) * 3.4;
      rig.slashLight.color.setHex(0x6d28d9);
      rig.slashLight.position.set(0.22, 1.55, 0.82);
      if (state.skillBeatsFired === 0 && p >= 0.40) {
        state.skillBeatsFired = 1;
        emitBeat('mage_bolt', 0, rightOrbWorldOrigin(_tmpVec));
      }
    } else if (preset === 'mage_chain_spark' || preset === 'mage_slot_2') {
      const hold = p < 0.84 ? smoothEnvelope(p / 0.18) : 1 - smoothEnvelope((p - 0.84) / 0.16);
      const snap = p >= 0.26 ? Math.sin(Math.min(1, (p - 0.26) / 0.48) * Math.PI) : 0;
      state.pelvisYaw = 0.28 * hold;
      state.spineTwistY = 0.52 * hold;
      state.spineLeanX = 0.14 * snap;
      state.rightShoulderX = -1.18 * hold;
      state.rightShoulderZ = 0.42 * hold;
      state.rightElbowX = -0.22 * snap - 0.55 * (1 - snap);
      state.rightWristX = 0.68 * snap;
      state.leftShoulderX = -1.24 * hold;
      state.leftShoulderZ = -0.56 * hold;
      state.leftElbowX = -0.45 * hold;
      state.targetSlashLight = hold * 3.8;
      rig.slashLight.color.setHex(0x7e22ce);
      if (state.skillBeatsFired === 0 && p >= 0.38) {
        state.skillBeatsFired = 1;
        emitBeat('mage_chain', 0, rightOrbWorldOrigin(_tmpVec));
      }
    } else if (preset === 'mage_abyssal_lance' || preset === 'mage_slot_3') {
      const charge = p < 0.34 ? smoothEnvelope(p / 0.34) : 1 - smoothEnvelope((p - 0.34) / 0.18);
      const thrust = p >= 0.32 ? Math.sin(Math.min(1, (p - 0.32) / 0.56) * Math.PI) : 0;
      state.leftHipX = -0.42 * thrust;
      state.rightHipX = 0.28 * thrust;
      state.leftKneeSwing = 0.72 * thrust;
      state.rightKneeSwing = 0.42 * thrust;
      state.spineLeanX = -0.14 * charge + 0.28 * thrust;
      state.spineTwistY = 0.46 * thrust - 0.30 * charge;
      state.rightShoulderX = -0.96 * charge - 1.32 * thrust;
      state.rightShoulderZ = 0.26;
      state.rightElbowX = -1.18 * charge - 0.16 * thrust;
      state.rightWristX = 0.82 * thrust;
      state.leftShoulderX = -1.15 * thrust - 0.50 * charge;
      state.leftShoulderZ = -0.34;
      state.leftElbowX = -0.35;
      state.targetSlashLight = (charge * 0.5 + thrust) * 4.2;
      rig.slashLight.color.setHex(0x581c87);
      if (state.skillBeatsFired === 0 && p >= 0.42) {
        state.skillBeatsFired = 1;
        emitBeat('mage_lance', 0, rightOrbWorldOrigin(_tmpVec));
      }
    } else if (preset === 'mage_tempest_ring' || preset === 'mage_slot_4') {
      const spinEase = smoothEnvelope(THREE.MathUtils.clamp((p - 0.12) / 0.72, 0, 1));
      const active = p > 0.10 && p < 0.88 ? Math.sin(((p - 0.10) / 0.78) * Math.PI) : 0;
      state.spinYawAdditive = -Math.PI * 2 * spinEase;
      state.spineLeanX = -0.12 * active;
      state.rightShoulderX = -1.42 * active;
      state.rightShoulderZ = 0.96 * active;
      state.rightElbowX = -0.22;
      state.rightWristX = 0.42 * active;
      state.leftShoulderX = -1.48 * active;
      state.leftShoulderZ = -0.92 * active;
      state.leftElbowX = -0.24;
      state.targetSlashLight = active * 4.4;
      rig.slashLight.color.setHex(0x6d28d9);
      if (state.skillBeatsFired === 0 && p >= 0.36) {
        state.skillBeatsFired = 1;
        emitBeat('mage_tempest', 0);
      }
    } else if (preset === 'mage_violet_nova') {
      const gather = p < 0.38 ? smoothEnvelope(p / 0.38) : 1 - smoothEnvelope((p - 0.38) / 0.14);
      const burst = p >= 0.36 ? Math.sin(Math.min(1, (p - 0.36) / 0.58) * Math.PI) : 0;
      state.spineLeanX = 0.24 * gather - 0.26 * burst;
      state.leftHipX = -0.36 * gather;
      state.rightHipX = -0.30 * gather;
      state.leftKneeSwing = 0.68 * gather;
      state.rightKneeSwing = 0.60 * gather;
      state.leftShoulderX = -1.12 * gather - 0.45 * burst;
      state.leftShoulderZ = 0.28 * gather - 1.28 * burst;
      state.leftElbowX = -1.40 * gather - 0.16 * burst;
      state.rightShoulderX = -1.04 * gather - 0.45 * burst;
      state.rightShoulderZ = -0.22 * gather + 1.18 * burst;
      state.rightElbowX = -1.16 * gather - 0.18 * burst;
      state.rightWristX = 0.36 * burst;
      state.transformAuraBoost = gather * 0.45 + burst * 0.95;
      state.targetSlashLight = (gather * 0.5 + burst * 1.4) * 3.8;
      rig.slashLight.color.setHex(0x86198f);
      if (state.skillBeatsFired === 0 && p >= 0.42) {
        state.skillBeatsFired = 1;
        emitBeat('mage_nova', 0);
      }
    } else if (preset === 'mage_storm_vortex') {
      const channel = p < 0.18 ? smoothEnvelope(p / 0.18) : p > 0.84 ? 1 - smoothEnvelope((p - 0.84) / 0.16) : 1;
      const swirl = Math.sin(p * Math.PI * 6) * 0.16 * channel;
      state.spineLeanX = -0.14 * channel;
      state.rightShoulderX = -2.06 * channel;
      state.rightShoulderZ = 0.34 * channel + swirl;
      state.rightElbowX = -0.22 * channel;
      state.rightWristX = 0.45 * channel;
      state.leftShoulderX = -1.42 * channel;
      state.leftShoulderZ = -0.46 * channel;
      state.leftElbowX = -0.45 * channel;
      state.targetSlashLight = channel * 4.8;
      rig.slashLight.color.setHex(0x3730a3);
      if (state.skillBeatsFired === 0 && p >= 0.32) {
        state.skillBeatsFired = 1;
        emitBeat('mage_vortex', 0);
      }
      if (state.skillBeatsFired === 1 && p >= 0.68) {
        state.skillBeatsFired = 2;
        emitBeat('mage_vortex_pulse', 1);
      }
    } else if (preset === 'mage_thunder_cataclysm') {
      const raise = p < 0.42 ? smoothEnvelope(p / 0.34) : 1 - smoothEnvelope((p - 0.42) / 0.16);
      const slam = p >= 0.38 ? Math.sin(Math.min(1, (p - 0.38) / 0.50) * Math.PI) : 0;
      state.spineLeanX = -0.20 * raise + 0.36 * slam;
      state.leftShoulderX = -2.55 * raise - 0.45 * slam;
      state.leftShoulderZ = -0.34;
      state.leftElbowX = -0.18;
      state.rightShoulderX = -2.18 * raise - 0.52 * slam;
      state.rightShoulderZ = 0.36;
      state.rightElbowX = -0.22;
      state.rightWristX = 0.72 * slam;
      state.targetSlashLight = (raise * 0.6 + slam * 1.5) * 4.2;
      rig.slashLight.color.setHex(0x6d28d9);
      if (state.skillBeatsFired === 0 && p >= 0.44) {
        state.skillBeatsFired = 1;
        emitBeat('mage_cataclysm', 0);
      }
      if (state.skillBeatsFired === 1 && p >= 0.72) {
        state.skillBeatsFired = 2;
        emitBeat('mage_cataclysm_aftershock', 1);
      }
    } else if (preset === 'mage_sovereign_aegis') {
      const rise = p < 0.22 ? smoothEnvelope(p / 0.22) : p > 0.86 ? 1 - smoothEnvelope((p - 0.86) / 0.14) : 1;
      state.customPelvisYOverride = 0.94 + rise * 0.14;
      state.spineLeanX = -0.14 * rise;
      state.leftHipX = THREE.MathUtils.lerp(state.leftHipX, -0.18, rise);
      state.rightHipX = THREE.MathUtils.lerp(state.rightHipX, 0.10, rise);
      state.leftKneeSwing = THREE.MathUtils.lerp(state.leftKneeSwing, 0.36, rise);
      state.rightKneeSwing = THREE.MathUtils.lerp(state.rightKneeSwing, 0.22, rise);
      state.leftShoulderX = -1.78 * rise;
      state.leftShoulderZ = -0.88 * rise;
      state.leftElbowX = -0.28 * rise;
      state.rightShoulderX = -1.62 * rise;
      state.rightShoulderZ = 0.84 * rise;
      state.rightElbowX = -0.28 * rise;
      state.rightWristX = 0.42 * rise;
      state.transformAuraBoost = rise * 1.1;
      state.targetSlashLight = rise * 5.4;
      rig.slashLight.color.setHex(0x86198f);
      if (state.skillBeatsFired === 0 && p >= 0.28) {
        state.skillBeatsFired = 1;
        emitBeat('mage_sovereign', 0);
      }
      if (state.skillBeatsFired === 1 && p >= 0.62) {
        state.skillBeatsFired = 2;
        emitBeat('mage_sovereign_burst', 1);
      }
    } else {
      // mage_astral_apocalypse (Lv.50 Ultimate)
      const lev = p < 0.20 ? smoothEnvelope(p / 0.20) : p > 0.86 ? 1 - smoothEnvelope((p - 0.86) / 0.14) : 1;
      const slam = p >= 0.46 && p < 0.86 ? Math.sin(((p - 0.46) / 0.40) * Math.PI) : 0;
      state.customPelvisYOverride = 0.94 + lev * 0.22;
      state.spineLeanX = -0.20 * lev + 0.36 * slam;
      state.leftHipX = THREE.MathUtils.lerp(state.leftHipX, -0.22, lev);
      state.rightHipX = THREE.MathUtils.lerp(state.rightHipX, 0.12, lev);
      state.leftKneeSwing = THREE.MathUtils.lerp(state.leftKneeSwing, 0.42, lev);
      state.rightKneeSwing = THREE.MathUtils.lerp(state.rightKneeSwing, 0.24, lev);
      state.leftShoulderX = -2.62 * lev + 1.22 * slam;
      state.leftShoulderZ = -0.44 * lev;
      state.leftElbowX = -0.18 * lev;
      state.rightShoulderX = -2.26 * lev + 0.96 * slam;
      state.rightShoulderZ = 0.44 * lev;
      state.rightElbowX = -0.20 * lev;
      state.rightWristX = 0.68 * slam;
      state.transformAuraBoost = lev * 1.45;
      state.targetSlashLight = lev * 6.4;
      rig.slashLight.color.setHex(0x5b21b6);
      if (state.skillBeatsFired === 0 && p >= 0.22) {
        state.skillBeatsFired = 1;
        emitBeat('mage_apocalypse_summon', 0);
      }
      if (state.skillBeatsFired === 1 && p >= 0.54) {
        state.skillBeatsFired = 2;
        emitBeat('mage_apocalypse_meteor', 1);
      }
      if (state.skillBeatsFired === 2 && p >= 0.78) {
        state.skillBeatsFired = 3;
        emitBeat('mage_apocalypse_finale', 2);
      }
    }
  } else if (state.skillKit === 'seraph_orb') {
    state.targetCombatForwardSpeed = 0;
    const rightOrbWorldOrigin = (out: THREE.Vector3) => {
      group.updateMatrixWorld(true);
      rig.orbGroup.updateMatrixWorld(true);
      out.set(0, 0, 0).applyMatrix4(rig.orbGroup.matrixWorld);
      return out;
    };
    if (state.skillSlot === 1) {
      const lWave = p < 0.46 ? Math.sin((p / 0.46) * Math.PI) : 0;
      const rWave = p >= 0.42 ? Math.sin(((p - 0.42) / 0.58) * Math.PI) : 0;
      state.wingBurstSpread = 0;
      state.transformAuraBoost = Math.max(lWave, rWave) * 0.9;
      state.spineTwistY = -0.58 * lWave + 0.58 * rWave;
      state.leftShoulderX = -1.48 * lWave - 0.35;
      state.leftShoulderZ = -0.35;
      state.leftElbowX = -0.18;
      state.rightShoulderX = -1.48 * rWave - 0.35;
      state.rightShoulderZ = 0.35;
      state.rightElbowX = -0.18;
      state.targetSlashLight = Math.max(lWave, rWave) * 5.6;
      rig.slashLight.color.setHex(0x6d28d9);
      if (state.skillBeatsFired === 0 && p >= 0.22) {
        state.skillBeatsFired = 1;
        getLeftHandWorldPos(_tmpVec);
        emitBeat('seraph_orb_barrage', 0, _tmpVec);
      }
      if (state.skillBeatsFired === 1 && p >= 0.58) {
        state.skillBeatsFired = 2;
        emitBeat('seraph_orb_barrage', 1, rightOrbWorldOrigin(_tmpVec));
      }
    } else if (state.skillSlot === 2) {
      const spinEase = smoothEnvelope(THREE.MathUtils.clamp((p - 0.08) / 0.82, 0, 1));
      const active = p > 0.08 && p < 0.88 ? Math.sin(((p - 0.08) / 0.80) * Math.PI) : 0;
      state.spinYawAdditive = -Math.PI * 2 * spinEase;
      state.wingBurstSpread = 0;
      state.transformAuraBoost = active * 1.15;
      state.leftShoulderX = -1.42 * active;
      state.leftShoulderZ = -1.16 * active;
      state.rightShoulderX = -1.42 * active;
      state.rightShoulderZ = 1.16 * active;
      state.targetSlashLight = active * 6.0;
      rig.slashLight.color.setHex(0x86198f);
      if (state.skillBeatsFired === 0 && p >= 0.28) {
        state.skillBeatsFired = 1;
        emitBeat('seraph_orb_maelstrom', 0);
      }
      if (state.skillBeatsFired === 1 && p >= 0.64) {
        state.skillBeatsFired = 2;
        emitBeat('seraph_orb_maelstrom', 1);
      }
    } else if (state.skillSlot === 3) {
      const hold = p < 0.18 ? smoothEnvelope(p / 0.18) : p > 0.86 ? 1 - smoothEnvelope((p - 0.86) / 0.14) : 1;
      state.customPelvisYOverride = 0.95 + hold * 0.18;
      state.wingBurstSpread = 0;
      state.transformAuraBoost = hold * 1.3;
      state.spineLeanX = -0.16 * hold;
      state.leftHipX = THREE.MathUtils.lerp(state.leftHipX, -0.20, hold);
      state.rightHipX = THREE.MathUtils.lerp(state.rightHipX, 0.12, hold);
      state.leftKneeSwing = THREE.MathUtils.lerp(state.leftKneeSwing, 0.40, hold);
      state.rightKneeSwing = THREE.MathUtils.lerp(state.rightKneeSwing, 0.24, hold);
      state.leftShoulderX = -2.35 * hold;
      state.leftShoulderZ = -0.52 * hold;
      state.rightShoulderX = -2.35 * hold;
      state.rightShoulderZ = 0.52 * hold;
      state.targetSlashLight = hold * 6.4;
      rig.slashLight.color.setHex(0x3730a3);
      if (state.skillBeatsFired === 0 && p >= 0.26) {
        state.skillBeatsFired = 1;
        emitBeat('seraph_orb_singularity', 0);
      }
      if (state.skillBeatsFired === 1 && p >= 0.64) {
        state.skillBeatsFired = 2;
        emitBeat('seraph_orb_singularity_pop', 1);
      }
    } else {
      const raiseW = p < 0.16 ? smoothEnvelope(p / 0.16) : p > 0.86 ? 1 - smoothEnvelope((p - 0.86) / 0.14) : 1;
      state.customPelvisYOverride = 0.96 + raiseW * 0.22;
      state.wingBurstSpread = 0;
      state.transformAuraBoost = raiseW * 1.65;
      state.spineLeanX = -0.18 * raiseW;
      state.leftHipX = THREE.MathUtils.lerp(state.leftHipX, -0.24, raiseW);
      state.rightHipX = THREE.MathUtils.lerp(state.rightHipX, 0.12, raiseW);
      state.leftKneeSwing = THREE.MathUtils.lerp(state.leftKneeSwing, 0.44, raiseW);
      state.rightKneeSwing = THREE.MathUtils.lerp(state.rightKneeSwing, 0.24, raiseW);
      state.leftShoulderX = -2.66 * raiseW;
      state.leftShoulderZ = -0.36 * raiseW;
      state.rightShoulderX = -2.66 * raiseW;
      state.rightShoulderZ = 0.36 * raiseW;
      state.targetSlashLight = raiseW * 7.2;
      rig.slashLight.color.setHex(0x5b21b6);
      if (state.skillBeatsFired === 0 && p >= 0.18) {
        state.skillBeatsFired = 1;
        emitBeat('seraph_orb_judgement', 0);
      }
      if (state.skillBeatsFired === 1 && p >= 0.52) {
        state.skillBeatsFired = 2;
        emitBeat('seraph_orb_judgement', 1);
      }
      if (state.skillBeatsFired === 2 && p >= 0.78) {
        state.skillBeatsFired = 3;
        emitBeat('seraph_orb_judgement_end', 2);
      }
    }
  } else if (state.skillKit === 'normal_dagger') {
    state.targetCombatForwardSpeed = 0;
    const preset = state.posePreset ?? `ass_slot_${state.skillSlot}`;
    const coilIn = (endT: number) =>
      p < endT ? smoothEnvelope(p / endT) : 1 - smoothEnvelope(Math.max(0, (p - endT) / 0.13));
    const whipStrike = (startT: number, durT: number) => {
      if (p < startT) return 0;
      const u = THREE.MathUtils.clamp((p - startT) / durT, 0, 1);
      return Math.sin(Math.pow(u, 0.56) * Math.PI);
    };
    const whipProgress = (startT: number, durT: number) =>
      smoothEnvelope(Math.pow(THREE.MathUtils.clamp((p - startT) / durT, 0, 1), 0.62));

    if (preset === 'ass_shadow_jab' || preset === 'ass_slot_1') {
      const coil = coilIn(0.20);
      const thrust = whipStrike(0.18, 0.42);
      const follow = whipStrike(0.54, 0.36);
      state.customPelvisYOverride = THREE.MathUtils.lerp(0.92, 0.74, coil * 0.85 + thrust * 0.65);
      state.pelvisYaw = -0.34 * coil + 0.36 * thrust - 0.16 * follow;
      state.spineTwistY = -0.48 * coil + 0.52 * thrust - 0.24 * follow;
      state.spineLeanX = -0.14 * coil + 0.38 * thrust + 0.14 * follow;
      state.leftHipX = 0.22 * coil - 0.64 * thrust - 0.24 * follow;
      state.rightHipX = -0.26 * coil + 0.44 * thrust + 0.12 * follow;
      state.leftKneeSwing = 0.54 * coil + 0.96 * thrust + 0.28 * follow;
      state.rightKneeSwing = 0.66 * coil + 0.32 * thrust + 0.22 * follow;
      state.rightShoulderX = -0.36 * coil - 1.56 * thrust + 0.24 * follow;
      state.rightShoulderZ = 0.28 * coil + 0.16 * thrust;
      state.rightShoulderY = -0.32 * coil + 0.30 * thrust;
      state.rightElbowX = -1.36 * coil - 0.10 * thrust - 0.68 * follow;
      state.rightWristX = -0.28 * coil + 0.46 * thrust;
      state.rightWristY = -0.24 * coil + 0.32 * thrust;
      state.leftShoulderX = -0.46 * coil + 0.42 * thrust - 1.24 * follow;
      state.leftShoulderZ = -0.26 - 0.36 * follow;
      state.leftShoulderY = 0.22 * thrust - 0.28 * follow;
      state.leftElbowX = -1.16 + 0.32 * thrust - 0.14 * follow + 0.62 * follow;
      state.leftWristX = 0.24 * follow;
      state.leftWristY = -0.26 * follow;
      if (p > 0.20 && p < 0.64) {
        const w = Math.sin(Math.pow(THREE.MathUtils.clamp((p - 0.20) / 0.44, 0, 1), 0.65) * Math.PI);
        state.bashOpacity = w * 0.62;
        state.bashScale = 0.92 + w * 0.28;
        state.bashProgress = whipProgress(0.20, 0.44);
        rig.bashTrailMesh.position.set(0.06, 1.18, 1.26);
        rig.slashLight.color.setHex(0xe11d48);
        state.targetSlashLight = w * 3.0;
      }
      if (state.skillBeatsFired === 0 && p >= 0.32) {
        state.skillBeatsFired = 1;
        emitBeat('ass_shadow_jab', 0);
      }
    } else if (preset === 'ass_crimson_step' || preset === 'ass_slot_2') {
      const crouch = coilIn(0.20);
      const cutR = whipStrike(0.18, 0.38);
      const cutL = whipStrike(0.46, 0.44);
      state.customPelvisYOverride = THREE.MathUtils.lerp(0.92, 0.70, Math.max(crouch * 0.9, Math.max(cutR, cutL) * 0.78));
      state.pelvisYaw = -0.30 * crouch + 0.36 * cutR - 0.36 * cutL;
      state.spineTwistY = -0.44 * crouch + 0.52 * cutR - 0.52 * cutL;
      state.spineLeanX = -0.10 * crouch + 0.34 * cutR + 0.36 * cutL;
      state.leftHipX = -0.38 * crouch - 0.58 * cutR + 0.36 * cutL;
      state.rightHipX = 0.24 * crouch + 0.40 * cutR - 0.60 * cutL;
      state.leftKneeSwing = 0.68 * crouch + 0.92 * cutR + 0.34 * cutL;
      state.rightKneeSwing = 0.52 * crouch + 0.34 * cutR + 0.94 * cutL;
      state.rightShoulderX = -1.68 * crouch - 0.28 * cutR + 0.42 * cutL;
      state.rightShoulderZ = 0.74 * crouch - 0.24 * cutR + 0.16 * cutL;
      state.rightShoulderY = -0.34 * crouch + 0.38 * cutR;
      state.rightElbowX = -1.32 * crouch - 0.14 * cutR - 0.92 * cutL;
      state.rightWristX = -0.26 * crouch + 0.48 * cutR;
      state.rightWristY = -0.24 * crouch + 0.34 * cutR;
      state.leftShoulderX = 0.36 * cutR - 1.72 * cutL;
      state.leftShoulderZ = -0.58 * crouch - 0.42 * cutL + 0.22 * cutR;
      state.leftShoulderY = 0.32 * cutR - 0.38 * cutL;
      state.leftElbowX = -1.24 * (1 - cutL * 0.82);
      state.leftWristX = -0.20 * cutR + 0.48 * cutL;
      state.leftWristY = 0.24 * cutR - 0.34 * cutL;
      if (p > 0.20 && p < 0.88) {
        const w = Math.max(cutR, cutL);
        state.slashOpacity = cutR * 0.66;
        state.slashScale = 1.22;
        state.slashProgress = whipProgress(0.20, 0.34);
        state.leftSlashOpacity = cutL * 0.66;
        state.leftSlashScale = 1.26;
        state.leftSlashProgress = whipProgress(0.46, 0.40);
        if (rig.slashTrailMesh.geometry !== slashCrescentGeo) rig.slashTrailMesh.geometry = slashCrescentGeo;
        if (rig.leftSlashTrailMesh.geometry !== slashCrescentGeo) rig.leftSlashTrailMesh.geometry = slashCrescentGeo;
        rig.slashTrailMesh.position.set(0.08, 1.18, 0.48);
        rig.slashTrailMesh.rotation.set(Math.PI * 0.44, -0.68, 0.36);
        rig.leftSlashTrailMesh.position.set(-0.08, 1.24, 0.50);
        rig.leftSlashTrailMesh.rotation.set(Math.PI * 0.44, 0.68, -0.36);
        rig.slashLight.color.setHex(0xdc2626);
        state.targetSlashLight = w * 3.6;
      }
      if (state.skillBeatsFired === 0 && p >= 0.28) {
        state.skillBeatsFired = 1;
        emitBeat('ass_crimson_step', 0);
      }
      if (state.skillBeatsFired === 1 && p >= 0.56) {
        state.skillBeatsFired = 2;
        emitBeat('ass_crimson_cut', 1);
      }
    } else if (preset === 'ass_fang_cross' || preset === 'ass_slot_3') {
      const coil = coilIn(0.24);
      const cross = whipStrike(0.22, 0.52);
      state.customPelvisYOverride = THREE.MathUtils.lerp(0.92, 0.68, coil * 0.8 + cross * 0.65);
      state.spineLeanX = -0.22 * coil + 0.40 * cross;
      state.pelvisYaw = 0.14 * coil - 0.14 * cross;
      state.leftHipX = 0.18 * coil - 0.64 * cross;
      state.rightHipX = -0.22 * coil + 0.42 * cross;
      state.leftKneeSwing = 0.58 * coil + 1.02 * cross;
      state.rightKneeSwing = 0.66 * coil + 0.46 * cross;
      state.rightShoulderX = -1.96 * coil - 0.18 * cross;
      state.rightShoulderZ = 0.96 * coil - 0.24 * cross;
      state.rightShoulderY = -0.40 * coil + 0.42 * cross;
      state.rightElbowX = -1.36 * coil - 0.12 * cross;
      state.rightWristX = -0.32 * coil + 0.48 * cross;
      state.rightWristY = -0.28 * coil + 0.38 * cross;
      state.leftShoulderX = -1.96 * coil - 0.18 * cross;
      state.leftShoulderZ = -0.96 * coil + 0.24 * cross;
      state.leftShoulderY = 0.40 * coil - 0.42 * cross;
      state.leftElbowX = -1.36 * coil - 0.12 * cross;
      state.leftWristX = -0.32 * coil + 0.48 * cross;
      state.leftWristY = 0.28 * coil - 0.38 * cross;
      if (p > 0.22 && p < 0.78) {
        const w = cross;
        state.slashOpacity = w * 0.72;
        state.leftSlashOpacity = w * 0.72;
        state.slashScale = 1.28;
        state.leftSlashScale = 1.28;
        state.slashProgress = whipProgress(0.22, 0.52);
        state.leftSlashProgress = state.slashProgress;
        if (rig.slashTrailMesh.geometry !== slashCrescentGeo) rig.slashTrailMesh.geometry = slashCrescentGeo;
        if (rig.leftSlashTrailMesh.geometry !== slashCrescentGeo) rig.leftSlashTrailMesh.geometry = slashCrescentGeo;
        rig.slashTrailMesh.position.set(0.06, 1.22, 0.54);
        rig.slashTrailMesh.rotation.set(Math.PI * 0.34, -0.78, 0.52);
        rig.leftSlashTrailMesh.position.set(-0.06, 1.22, 0.54);
        rig.leftSlashTrailMesh.rotation.set(Math.PI * 0.34, 0.78, -0.52);
        rig.slashLight.color.setHex(0xe11d48);
        state.targetSlashLight = w * 4.0;
      }
      if (state.skillBeatsFired === 0 && p >= 0.34) {
        state.skillBeatsFired = 1;
        emitBeat('ass_fang_cross', 0);
      }
    } else if (preset === 'ass_phantom_feint' || preset === 'ass_slot_4') {
      const crouch = coilIn(0.16);
      const spinT = THREE.MathUtils.clamp((p - 0.14) / 0.58, 0, 1);
      const spinCurve = smoothEnvelope(Math.pow(spinT, 0.76));
      const spinActive = whipStrike(0.14, 0.64);
      const finish = whipStrike(0.70, 0.24);
      state.customPelvisYOverride = THREE.MathUtils.lerp(0.92, 0.72, crouch * 0.8 + spinActive * 0.55);
      state.spinYawAdditive = -Math.PI * 2 * spinCurve;
      state.spineLeanX = 0.26 * crouch + 0.32 * spinActive + 0.18 * finish;
      state.spineTwistY = -0.34 * crouch + 0.42 * spinActive;
      state.leftHipX = -0.34 * crouch - 0.48 * spinActive - 0.38 * finish;
      state.rightHipX = 0.20 * crouch + 0.32 * spinActive + 0.26 * finish;
      state.leftKneeSwing = 0.64 * crouch + 0.84 * spinActive + 0.52 * finish;
      state.rightKneeSwing = 0.54 * crouch + 0.68 * spinActive + 0.38 * finish;
      state.rightShoulderX = -0.62 * crouch - 1.38 * spinActive;
      state.rightShoulderZ = 0.28 * crouch + 1.02 * spinActive;
      state.rightShoulderY = 0.36 * spinActive;
      state.rightElbowX = -1.24 * crouch - 0.24 * spinActive - 0.62 * finish;
      state.rightWristY = 0.38 * spinActive;
      state.leftShoulderX = -0.62 * crouch - 1.32 * spinActive;
      state.leftShoulderZ = -0.28 * crouch - 1.02 * spinActive;
      state.leftShoulderY = -0.36 * spinActive;
      state.leftElbowX = -1.24 * crouch - 0.24 * spinActive - 0.62 * finish;
      state.leftWristY = -0.38 * spinActive;
      if (spinActive > 0.02) {
        state.slashOpacity = spinActive * 0.68;
        state.leftSlashOpacity = spinActive * 0.66;
        state.slashScale = 1.42;
        state.leftSlashScale = 1.38;
        state.slashProgress = spinCurve;
        state.leftSlashProgress = (spinCurve + 0.5) % 1;
        rig.slashTrailMesh.position.set(0, 1.18, 0.24);
        rig.slashTrailMesh.rotation.set(Math.PI * 0.5, 0.16, -spinCurve * Math.PI * 2);
        rig.leftSlashTrailMesh.position.set(0, 1.34, 0.24);
        rig.leftSlashTrailMesh.rotation.set(Math.PI * 0.5, -0.16, -spinCurve * Math.PI * 2 + Math.PI);
        rig.slashLight.color.setHex(0xbe123c);
        state.targetSlashLight = spinActive * 4.2;
      }
      if (state.skillBeatsFired === 0 && p >= 0.24) {
        state.skillBeatsFired = 1;
        emitBeat('ass_phantom_feint_1', 0);
      }
      if (state.skillBeatsFired === 1 && p >= 0.58) {
        state.skillBeatsFired = 2;
        emitBeat('ass_phantom_feint_2', 1);
      }
    } else if (preset === 'ass_blood_crescent') {
      const coil = coilIn(0.22);
      const sweep = whipStrike(0.20, 0.56);
      state.customPelvisYOverride = THREE.MathUtils.lerp(0.92, 0.72, coil * 0.7 + sweep * 0.72);
      state.pelvisYaw = -0.36 * coil + 0.36 * sweep;
      state.spineTwistY = -0.52 * coil + 0.52 * sweep;
      state.spineLeanX = -0.16 * coil + 0.38 * sweep;
      state.leftHipX = 0.24 * coil - 0.62 * sweep;
      state.rightHipX = -0.28 * coil + 0.42 * sweep;
      state.leftKneeSwing = 0.56 * coil + 0.96 * sweep;
      state.rightKneeSwing = 0.68 * coil + 0.38 * sweep;
      state.rightShoulderX = -1.56 * coil - 0.32 * sweep;
      state.rightShoulderZ = 1.04 * coil - 0.22 * sweep;
      state.rightShoulderY = -0.42 * coil + 0.42 * sweep;
      state.rightElbowX = -1.28 * coil - 0.14 * sweep;
      state.rightWristX = -0.32 * coil + 0.48 * sweep;
      state.rightWristY = -0.30 * coil + 0.42 * sweep;
      state.leftShoulderX = -0.58 * coil - 1.48 * sweep;
      state.leftShoulderZ = -0.78 * coil + 0.18 * sweep;
      state.leftShoulderY = 0.32 * coil - 0.40 * sweep;
      state.leftElbowX = -1.10 * coil - 0.16 * sweep;
      state.leftWristX = -0.22 * coil + 0.42 * sweep;
      state.leftWristY = 0.24 * coil - 0.36 * sweep;
      if (sweep > 0.02) {
        state.slashOpacity = sweep * 0.80;
        state.leftSlashOpacity = sweep * 0.70;
        state.slashScale = 1.50;
        state.leftSlashScale = 1.40;
        state.slashProgress = whipProgress(0.20, 0.56);
        state.leftSlashProgress = state.slashProgress;
        if (rig.slashTrailMesh.geometry !== slashCrescentGeo) rig.slashTrailMesh.geometry = slashCrescentGeo;
        if (rig.leftSlashTrailMesh.geometry !== slashCrescentGeo) rig.leftSlashTrailMesh.geometry = slashCrescentGeo;
        rig.slashTrailMesh.position.set(0.0, 1.24, 0.54);
        rig.slashTrailMesh.rotation.set(Math.PI * 0.46, -0.34, 0.28);
        rig.leftSlashTrailMesh.position.set(0.0, 1.32, 0.50);
        rig.leftSlashTrailMesh.rotation.set(Math.PI * 0.46, 0.34, -0.28);
        rig.slashLight.color.setHex(0xe11d48);
        state.targetSlashLight = sweep * 4.8;
      }
      if (state.skillBeatsFired === 0 && p >= 0.36) {
        state.skillBeatsFired = 1;
        emitBeat('ass_blood_crescent', 0);
      }
    } else if (preset === 'ass_wolf_blink') {
      const crouch = p < 0.20 ? smoothEnvelope(p / 0.20) : 1 - smoothEnvelope(Math.max(0, (p - 0.20) / 0.14));
      const lunge = whipStrike(0.18, 0.34);
      const cross = whipStrike(0.48, 0.42);
      state.customPelvisYOverride = THREE.MathUtils.lerp(0.92, 0.62, Math.max(crouch, lunge * 0.55));
      state.spineLeanX = 0.40 * crouch + 0.32 * lunge + 0.38 * cross;
      state.pelvisYaw = -0.24 * lunge + 0.28 * cross;
      state.spineTwistY = -0.34 * lunge + 0.40 * cross;
      state.leftHipX = -0.76 * Math.max(lunge, cross);
      state.rightHipX = 0.48 * Math.max(lunge, cross);
      state.leftKneeSwing = 1.12 * Math.max(crouch, lunge * 0.9);
      state.rightKneeSwing = 1.02 * crouch + 0.42 * cross;
      state.rightShoulderX = 0.64 * crouch - 1.78 * cross;
      state.rightShoulderZ = 0.38 * crouch + 0.64 * cross;
      state.rightShoulderY = -0.24 * lunge + 0.38 * cross;
      state.leftShoulderX = 0.64 * crouch - 1.78 * cross;
      state.leftShoulderZ = -0.38 * crouch - 0.64 * cross;
      state.leftShoulderY = 0.24 * lunge - 0.38 * cross;
      state.rightElbowX = -0.92 * crouch - 0.14 * cross;
      state.leftElbowX = -0.92 * crouch - 0.14 * cross;
      state.rightWristX = 0.46 * cross;
      state.leftWristX = 0.46 * cross;
      state.rightWristY = 0.32 * cross;
      state.leftWristY = -0.32 * cross;
      state.transformAuraBoost = Math.max(lunge, cross) * 1.05;
      state.targetSlashLight = Math.max(lunge, cross) * 4.8;
      rig.slashLight.color.setHex(0xdc2626);
      if (cross > 0.02) {
        state.slashOpacity = cross * 0.72;
        state.leftSlashOpacity = cross * 0.72;
        state.slashScale = 1.34;
        state.leftSlashScale = 1.34;
        state.slashProgress = whipProgress(0.48, 0.42);
        state.leftSlashProgress = state.slashProgress;
        if (rig.slashTrailMesh.geometry !== slashCrescentGeo) rig.slashTrailMesh.geometry = slashCrescentGeo;
        if (rig.leftSlashTrailMesh.geometry !== slashCrescentGeo) rig.leftSlashTrailMesh.geometry = slashCrescentGeo;
        rig.slashTrailMesh.position.set(0.08, 1.20, 0.54);
        rig.slashTrailMesh.rotation.set(Math.PI * 0.36, -0.74, 0.48);
        rig.leftSlashTrailMesh.position.set(-0.08, 1.20, 0.54);
        rig.leftSlashTrailMesh.rotation.set(Math.PI * 0.36, 0.74, -0.48);
      }
      if (state.skillBeatsFired === 0 && p >= 0.26) {
        state.skillBeatsFired = 1;
        emitBeat('ass_wolf_blink_dash', 0);
      }
      if (state.skillBeatsFired === 1 && p >= 0.56) {
        state.skillBeatsFired = 2;
        emitBeat('ass_wolf_blink_strike', 1);
      }
    } else if (preset === 'ass_umbral_flurry') {
      const flurryW = p < 0.12 ? smoothEnvelope(p / 0.12) : p > 0.84 ? 1 - smoothEnvelope((p - 0.84) / 0.16) : 1;
      const alt = Math.sin(p * Math.PI * 10);
      const bounce = Math.abs(Math.cos(p * Math.PI * 5));
      state.customPelvisYOverride = THREE.MathUtils.lerp(0.92, 0.74, flurryW * (0.72 + bounce * 0.24));
      state.spineLeanX = 0.32 * flurryW;
      state.pelvisYaw = alt * 0.32 * flurryW;
      state.spineTwistY = alt * 0.50 * flurryW;
      state.leftHipX = (-0.50 - alt * 0.12) * flurryW;
      state.rightHipX = (0.34 - alt * 0.12) * flurryW;
      state.leftKneeSwing = (0.78 + bounce * 0.18) * flurryW;
      state.rightKneeSwing = (0.48 + bounce * 0.18) * flurryW;
      state.rightShoulderX = (-1.18 + alt * 0.64) * flurryW;
      state.rightShoulderZ = (0.52 - alt * 0.34) * flurryW;
      state.rightShoulderY = alt * 0.34 * flurryW;
      state.rightElbowX = -0.18 - Math.max(0, -alt) * 0.96;
      state.rightWristX = alt * 0.36 * flurryW;
      state.rightWristY = alt * 0.30 * flurryW;
      state.leftShoulderX = (-1.18 - alt * 0.64) * flurryW;
      state.leftShoulderZ = (-0.52 - alt * 0.34) * flurryW;
      state.leftShoulderY = -alt * 0.34 * flurryW;
      state.leftElbowX = -0.18 - Math.max(0, alt) * 0.96;
      state.leftWristX = -alt * 0.36 * flurryW;
      state.leftWristY = -alt * 0.30 * flurryW;
      state.slashOpacity = flurryW * 0.68;
      state.leftSlashOpacity = flurryW * 0.68;
      state.slashScale = 1.28;
      state.leftSlashScale = 1.28;
      state.slashProgress = (p * 4) % 1;
      state.leftSlashProgress = (p * 4 + 0.5) % 1;
      if (rig.slashTrailMesh.geometry !== slashCrescentGeo) rig.slashTrailMesh.geometry = slashCrescentGeo;
      if (rig.leftSlashTrailMesh.geometry !== slashCrescentGeo) rig.leftSlashTrailMesh.geometry = slashCrescentGeo;
      rig.slashTrailMesh.position.set(0.10, 1.24, 0.50);
      rig.slashTrailMesh.rotation.set(Math.PI * 0.42, -0.58, alt * 0.58);
      rig.leftSlashTrailMesh.position.set(-0.10, 1.24, 0.50);
      rig.leftSlashTrailMesh.rotation.set(Math.PI * 0.42, 0.58, -alt * 0.58);
      rig.slashLight.color.setHex(0xbe123c);
      state.targetSlashLight = flurryW * 4.6;
      const marks = [0.20, 0.36, 0.52, 0.68];
      while (state.skillBeatsFired < marks.length && p >= marks[state.skillBeatsFired]) {
        const bIdx = state.skillBeatsFired++;
        emitBeat('ass_umbral_hit', bIdx);
      }
    } else if (preset === 'ass_eclipse_exec') {
      const hover = p < 0.40 ? smoothEnvelope(p / 0.22) : 1 - smoothEnvelope((p - 0.40) / 0.14);
      const exec = whipStrike(0.44, 0.46);
      state.customPelvisYOverride = 0.92 + hover * 0.32 - exec * 0.28;
      state.pelvisPitchFlip = -0.22 * hover + 0.26 * exec;
      state.spineLeanX = -0.24 * hover + 0.42 * exec;
      state.leftHipX = -0.32 * hover - 0.62 * exec;
      state.rightHipX = 0.24 * hover + 0.40 * exec;
      state.leftKneeSwing = 0.86 * hover + 1.04 * exec;
      state.rightKneeSwing = 0.72 * hover + 0.48 * exec;
      state.rightShoulderX = -2.06 * hover + 0.14 * exec;
      state.rightShoulderZ = 0.82 * hover - 0.24 * exec;
      state.rightShoulderY = -0.36 * hover + 0.40 * exec;
      state.leftShoulderX = -2.06 * hover + 0.14 * exec;
      state.leftShoulderZ = -0.82 * hover + 0.24 * exec;
      state.leftShoulderY = 0.36 * hover - 0.40 * exec;
      state.rightElbowX = -0.94 * hover - 0.14 * exec;
      state.leftElbowX = -0.94 * hover - 0.14 * exec;
      state.rightWristX = -0.34 * hover + 0.50 * exec;
      state.leftWristX = -0.34 * hover + 0.50 * exec;
      state.rightWristY = 0.34 * exec;
      state.leftWristY = -0.34 * exec;
      state.transformAuraBoost = (hover * 0.65 + exec * 1.25);
      state.targetSlashLight = (hover * 0.55 + exec * 1.45) * 4.5;
      rig.slashLight.color.setHex(0xe11d48);
      if (exec > 0.02) {
        state.slashOpacity = exec * 0.80;
        state.leftSlashOpacity = exec * 0.80;
        state.slashScale = 1.60;
        state.leftSlashScale = 1.60;
        state.slashProgress = whipProgress(0.44, 0.46);
        state.leftSlashProgress = state.slashProgress;
        if (rig.slashTrailMesh.geometry !== slashCrescentGeo) rig.slashTrailMesh.geometry = slashCrescentGeo;
        if (rig.leftSlashTrailMesh.geometry !== slashCrescentGeo) rig.leftSlashTrailMesh.geometry = slashCrescentGeo;
        rig.slashTrailMesh.position.set(0.08, 1.18, 0.58);
        rig.slashTrailMesh.rotation.set(Math.PI * 0.34, -0.82, 0.56);
        rig.leftSlashTrailMesh.position.set(-0.08, 1.18, 0.58);
        rig.leftSlashTrailMesh.rotation.set(Math.PI * 0.34, 0.82, -0.56);
      }
      if (state.skillBeatsFired === 0 && p >= 0.22) {
        state.skillBeatsFired = 1;
        emitBeat('ass_eclipse_mark', 0);
      }
      if (state.skillBeatsFired === 1 && p >= 0.58) {
        state.skillBeatsFired = 2;
        emitBeat('ass_eclipse_cleave', 1);
      }
    } else {
      // ass_sovereign_shadows (Lv.50 Ultimate)
      const domain = p < 0.24 ? smoothEnvelope(p / 0.22) : 1 - smoothEnvelope((p - 0.24) / 0.12);
      const rifts = whipStrike(0.22, 0.50);
      const fin = whipStrike(0.70, 0.28);
      const stormT = THREE.MathUtils.clamp((p - 0.22) / 0.48, 0, 1);
      const stormCurve = smoothEnvelope(Math.pow(stormT, 0.78));
      const pulse = Math.sin(stormT * Math.PI * 4);
      state.customPelvisYOverride = THREE.MathUtils.lerp(0.92, 0.62, domain * 0.75 + rifts * 0.42 + fin * 0.88);
      state.spinYawAdditive = rifts > 0 ? -Math.PI * 4 * stormCurve : 0;
      state.spineLeanX = 0.28 * domain + 0.24 * rifts + 0.42 * fin;
      state.spineTwistY = -0.36 * domain + pulse * 0.34 * rifts;
      state.leftHipX = -0.38 * domain - 0.46 * rifts - 0.64 * fin;
      state.rightHipX = 0.22 * domain + 0.32 * rifts + 0.42 * fin;
      state.leftKneeSwing = 0.74 * domain + 0.84 * rifts + 1.06 * fin;
      state.rightKneeSwing = 0.62 * domain + 0.64 * rifts + 0.48 * fin;
      state.rightShoulderX = -0.52 * domain - (1.42 + pulse * 0.38) * rifts - 1.98 * fin;
      state.rightShoulderZ = 0.34 * domain + 1.04 * rifts + 0.48 * fin;
      state.rightShoulderY = 0.36 * rifts + 0.40 * fin;
      state.rightElbowX = -1.24 * domain - (0.34 + Math.max(0, -pulse) * 0.44) * rifts - 0.14 * fin;
      state.rightWristX = 0.46 * fin + pulse * 0.24 * rifts;
      state.rightWristY = 0.36 * (rifts + fin);
      state.leftShoulderX = -0.52 * domain - (1.42 - pulse * 0.38) * rifts - 1.98 * fin;
      state.leftShoulderZ = -0.34 * domain - 1.04 * rifts - 0.48 * fin;
      state.leftShoulderY = -0.36 * rifts - 0.40 * fin;
      state.leftElbowX = -1.24 * domain - (0.34 + Math.max(0, pulse) * 0.44) * rifts - 0.14 * fin;
      state.leftWristX = 0.46 * fin - pulse * 0.24 * rifts;
      state.leftWristY = -0.36 * (rifts + fin);
      state.transformAuraBoost = Math.max(domain, rifts, fin) * 1.45;
      state.targetSlashLight = Math.max(domain * 0.75, rifts, fin * 1.45) * 5.2;
      rig.slashLight.color.setHex(0xbe123c);
      if (rifts > 0.02 || fin > 0.02) {
        const w = Math.max(rifts, fin);
        state.slashOpacity = w * 0.74;
        state.leftSlashOpacity = w * 0.74;
        state.slashScale = 1.56;
        state.leftSlashScale = 1.56;
        state.slashProgress = fin > 0.02 ? whipProgress(0.70, 0.28) : (stormCurve * 2) % 1;
        state.leftSlashProgress = fin > 0.02 ? state.slashProgress : (stormCurve * 2 + 0.5) % 1;
        rig.slashTrailMesh.position.set(0.06, 1.22, 0.44);
        rig.slashTrailMesh.rotation.set(Math.PI * 0.44, -0.45, -stormCurve * Math.PI * 4);
        rig.leftSlashTrailMesh.position.set(-0.06, 1.28, 0.44);
        rig.leftSlashTrailMesh.rotation.set(Math.PI * 0.44, 0.45, -stormCurve * Math.PI * 4 + Math.PI);
      }
      if (state.skillBeatsFired === 0 && p >= 0.18) {
        state.skillBeatsFired = 1;
        emitBeat('ass_sovereign_domain', 0);
      }
      if (state.skillBeatsFired === 1 && p >= 0.44) {
        state.skillBeatsFired = 2;
        emitBeat('ass_sovereign_rift', 1);
      }
      if (state.skillBeatsFired === 2 && p >= 0.62) {
        state.skillBeatsFired = 3;
        emitBeat('ass_sovereign_rift', 2);
      }
      if (state.skillBeatsFired === 3 && p >= 0.82) {
        state.skillBeatsFired = 4;
        emitBeat('ass_sovereign_finisher', 3);
      }
    }
  } else if (state.skillKit === 'seraph_dagger') {
    state.targetCombatForwardSpeed = 0;
    const preset = state.posePreset ?? `wolf_slot_${state.skillSlot}`;
    state.wingBurstSpread = 0;
    const wolfWhip = (startT: number, durT: number) => {
      if (p < startT) return 0;
      const u = THREE.MathUtils.clamp((p - startT) / durT, 0, 1);
      return Math.sin(Math.pow(u, 0.54) * Math.PI);
    };
    const wolfProgress = (startT: number, durT: number) =>
      smoothEnvelope(Math.pow(THREE.MathUtils.clamp((p - startT) / durT, 0, 1), 0.58));

    if (preset === 'wolf_savage_rend' || preset === 'wolf_slot_1') {
      const rCoil = p < 0.16 ? smoothEnvelope(p / 0.16) : 1 - smoothEnvelope(Math.max(0, (p - 0.16) / 0.12));
      const rSwipe = wolfWhip(0.14, 0.36);
      const lSwipe = wolfWhip(0.42, 0.48);
      state.customPelvisYOverride = THREE.MathUtils.lerp(0.92, 0.68, Math.max(rCoil * 0.75, Math.max(rSwipe, lSwipe) * 0.88));
      state.pelvisYaw = -0.32 * rCoil + 0.36 * rSwipe - 0.36 * lSwipe;
      state.spineTwistY = -0.44 * rCoil + 0.52 * rSwipe - 0.52 * lSwipe;
      state.spineLeanX = 0.22 * rCoil + 0.40 * Math.max(rSwipe, lSwipe);
      state.leftHipX = -0.62 * rSwipe + 0.34 * lSwipe;
      state.rightHipX = 0.38 * rSwipe - 0.62 * lSwipe;
      state.leftKneeSwing = 0.96 * rSwipe + 0.36 * lSwipe + 0.52 * rCoil;
      state.rightKneeSwing = 0.42 * rSwipe + 0.96 * lSwipe + 0.52 * rCoil;
      state.rightShoulderX = -1.68 * rCoil - 1.72 * rSwipe + 0.34 * lSwipe;
      state.rightShoulderZ = 0.24 * rCoil + 0.98 * rSwipe - 0.26 * lSwipe;
      state.rightShoulderY = -0.36 * rCoil + 0.40 * rSwipe;
      state.rightElbowX = -1.24 * rCoil - 0.14 * rSwipe - 0.88 * lSwipe;
      state.rightWristX = -0.26 * rCoil + 0.48 * rSwipe;
      state.rightWristY = 0.34 * rSwipe;
      state.leftShoulderX = 0.34 * rSwipe - 1.72 * lSwipe;
      state.leftShoulderZ = -0.98 * lSwipe + 0.26 * rSwipe;
      state.leftShoulderY = -0.40 * lSwipe;
      state.leftElbowX = -1.04 * rSwipe - 0.14 * lSwipe;
      state.leftWristX = 0.48 * lSwipe;
      state.leftWristY = -0.34 * lSwipe;
      state.transformAuraBoost = Math.max(rSwipe, lSwipe) * 1.15;
      state.targetSlashLight = Math.max(rSwipe, lSwipe) * 4.8;
      rig.slashLight.color.setHex(0xdc2626);
      if (rSwipe > 0.02) {
        state.slashOpacity = rSwipe * 0.78;
        state.slashScale = 1.42;
        state.slashProgress = wolfProgress(0.14, 0.36);
        if (rig.slashTrailMesh.geometry !== slashCrescentGeo) rig.slashTrailMesh.geometry = slashCrescentGeo;
        rig.slashTrailMesh.position.set(0.06, 1.16, 0.54);
        rig.slashTrailMesh.rotation.set(Math.PI * 0.40, -0.78, 0.42);
      }
      if (lSwipe > 0.02) {
        state.leftSlashOpacity = lSwipe * 0.78;
        state.leftSlashScale = 1.42;
        state.leftSlashProgress = wolfProgress(0.42, 0.48);
        if (rig.leftSlashTrailMesh.geometry !== slashCrescentGeo) rig.leftSlashTrailMesh.geometry = slashCrescentGeo;
        rig.leftSlashTrailMesh.position.set(-0.06, 1.20, 0.54);
        rig.leftSlashTrailMesh.rotation.set(Math.PI * 0.40, 0.78, -0.42);
      }
      if (state.skillBeatsFired === 0 && p >= 0.22) {
        state.skillBeatsFired = 1;
        emitBeat('wolf_rend_r', 0);
      }
      if (state.skillBeatsFired === 1 && p >= 0.52) {
        state.skillBeatsFired = 2;
        emitBeat('wolf_rend_l', 1);
      }
    } else if (preset === 'wolf_dire_pounce' || preset === 'wolf_slot_2') {
      const crouch = p < 0.20 ? smoothEnvelope(p / 0.20) : 1 - smoothEnvelope(Math.max(0, (p - 0.20) / 0.12));
      const leap = wolfWhip(0.16, 0.38);
      const slam = wolfWhip(0.44, 0.46);
      state.customPelvisYOverride = 0.92 - 0.34 * crouch + 0.56 * leap - 0.34 * slam;
      state.pelvisPitchFlip = 0.14 * crouch - 0.22 * leap + 0.26 * slam;
      state.spineLeanX = 0.42 * crouch - 0.20 * leap + 0.42 * slam;
      state.leftHipX = -0.80 * Math.max(crouch, slam) + 0.24 * leap;
      state.rightHipX = -0.58 * crouch + 0.44 * slam + 0.18 * leap;
      state.leftKneeSwing = 1.30 * Math.max(crouch, slam) + 0.42 * leap;
      state.rightKneeSwing = 1.24 * crouch + 0.50 * slam + 0.36 * leap;
      state.rightShoulderX = 0.58 * crouch - 2.04 * leap + 0.16 * slam;
      state.rightShoulderZ = 0.28 * crouch + 0.84 * leap - 0.24 * slam;
      state.rightShoulderY = -0.34 * leap + 0.38 * slam;
      state.rightElbowX = -1.16 * crouch - 0.22 * leap - 0.14 * slam;
      state.rightWristX = -0.34 * leap + 0.50 * slam;
      state.leftShoulderX = 0.58 * crouch - 2.04 * leap + 0.16 * slam;
      state.leftShoulderZ = -0.28 * crouch - 0.84 * leap + 0.24 * slam;
      state.leftShoulderY = 0.34 * leap - 0.38 * slam;
      state.leftElbowX = -1.16 * crouch - 0.22 * leap - 0.14 * slam;
      state.leftWristX = -0.34 * leap + 0.50 * slam;
      state.transformAuraBoost = Math.max(leap, slam) * 1.3;
      state.targetSlashLight = Math.max(leap, slam) * 5.2;
      rig.slashLight.color.setHex(0xe11d48);
      if (slam > 0.02) {
        state.slashOpacity = slam * 0.78;
        state.leftSlashOpacity = slam * 0.78;
        state.slashScale = 1.54;
        state.leftSlashScale = 1.54;
        state.slashProgress = wolfProgress(0.44, 0.46);
        state.leftSlashProgress = state.slashProgress;
        if (rig.slashTrailMesh.geometry !== slashCrescentGeo) rig.slashTrailMesh.geometry = slashCrescentGeo;
        if (rig.leftSlashTrailMesh.geometry !== slashCrescentGeo) rig.leftSlashTrailMesh.geometry = slashCrescentGeo;
        rig.slashTrailMesh.position.set(0.08, 1.14, 0.58);
        rig.slashTrailMesh.rotation.set(Math.PI * 0.34, -0.78, 0.52);
        rig.leftSlashTrailMesh.position.set(-0.08, 1.14, 0.58);
        rig.leftSlashTrailMesh.rotation.set(Math.PI * 0.34, 0.78, -0.52);
      }
      if (state.skillBeatsFired === 0 && p >= 0.20) {
        state.skillBeatsFired = 1;
        emitBeat('wolf_pounce_leap', 0);
      }
      if (state.skillBeatsFired === 1 && p >= 0.52) {
        state.skillBeatsFired = 2;
        emitBeat('wolf_pounce_slam', 1);
      }
    } else if (preset === 'wolf_claw_vortex' || preset === 'wolf_slot_3') {
      const spinT = THREE.MathUtils.clamp((p - 0.10) / 0.72, 0, 1);
      const spinCurve = smoothEnvelope(Math.pow(spinT, 0.76));
      const active = wolfWhip(0.10, 0.74);
      const fin = wolfWhip(0.76, 0.22);
      const pulse = Math.sin(spinT * Math.PI * 6);
      state.customPelvisYOverride = THREE.MathUtils.lerp(0.92, 0.70, active * 0.85 + fin * 0.35);
      state.spinYawAdditive = -Math.PI * 4 * spinCurve;
      state.spineLeanX = 0.36 * active + 0.24 * fin;
      state.spineTwistY = pulse * 0.28 * active;
      state.leftHipX = (-0.42 - pulse * 0.10) * active;
      state.rightHipX = (0.28 + pulse * 0.10) * active;
      state.leftKneeSwing = (0.76 + Math.abs(pulse) * 0.16) * active;
      state.rightKneeSwing = (0.62 + Math.abs(pulse) * 0.16) * active;
      state.rightShoulderX = (-1.42 + pulse * 0.32) * active - 0.36 * fin;
      state.rightShoulderZ = 1.04 * active + 0.92 * fin;
      state.rightShoulderY = 0.36 * active + 0.38 * fin;
      state.rightElbowX = -0.22 - Math.max(0, -pulse) * 0.52 - 0.12 * fin;
      state.rightWristX = 0.34 * active + 0.44 * fin;
      state.rightWristY = 0.36 * active;
      state.leftShoulderX = (-1.42 - pulse * 0.32) * active - 0.36 * fin;
      state.leftShoulderZ = -1.04 * active - 0.92 * fin;
      state.leftShoulderY = -0.36 * active - 0.38 * fin;
      state.leftElbowX = -0.22 - Math.max(0, pulse) * 0.52 - 0.12 * fin;
      state.leftWristX = 0.34 * active + 0.44 * fin;
      state.leftWristY = -0.36 * active;
      state.transformAuraBoost = Math.max(active, fin) * 1.4;
      state.targetSlashLight = Math.max(active, fin) * 5.8;
      rig.slashLight.color.setHex(0xbe123c);
      if (active > 0.02) {
        state.slashOpacity = active * 0.80;
        state.leftSlashOpacity = active * 0.80;
        state.slashScale = 1.64;
        state.leftSlashScale = 1.64;
        state.slashProgress = (spinCurve * 2) % 1;
        state.leftSlashProgress = (spinCurve * 2 + 0.5) % 1;
        rig.slashTrailMesh.position.set(0, 1.12, 0.24);
        rig.slashTrailMesh.rotation.set(Math.PI * 0.5, 0.22, -spinCurve * Math.PI * 4);
        rig.leftSlashTrailMesh.position.set(0, 1.28, 0.24);
        rig.leftSlashTrailMesh.rotation.set(Math.PI * 0.5, -0.22, -spinCurve * Math.PI * 4 + Math.PI);
      }
      const pullMarks = [0.24, 0.44, 0.64];
      while (state.skillBeatsFired < pullMarks.length && p >= pullMarks[state.skillBeatsFired]) {
        const bIdx = state.skillBeatsFired++;
        emitBeat('wolf_vortex_pull', bIdx);
      }
      if (state.skillBeatsFired === 3 && p >= 0.80) {
        state.skillBeatsFired = 4;
        emitBeat('wolf_vortex_hit', 3);
      }
    } else {
      // wolf_fenrir_roar (slot 4)
      const crouch = p < 0.26 ? smoothEnvelope(p / 0.22) : 1 - smoothEnvelope(Math.max(0, (p - 0.26) / 0.12));
      const howl = wolfWhip(0.24, 0.56);
      const brace = wolfWhip(0.74, 0.24);
      state.customPelvisYOverride = 0.92 - 0.30 * crouch + 0.08 * howl - 0.18 * brace;
      state.spineLeanX = 0.38 * crouch - 0.28 * howl + 0.24 * brace;
      state.leftHipX = -0.34 * crouch - 0.24 * howl - 0.38 * brace;
      state.rightHipX = 0.18 * crouch + 0.22 * howl + 0.24 * brace;
      state.leftKneeSwing = 0.82 * crouch + 0.18 * howl + 0.58 * brace;
      state.rightKneeSwing = 0.74 * crouch + 0.16 * howl + 0.48 * brace;
      state.rightShoulderX = -0.78 * crouch - 0.96 * howl + 0.24 * brace;
      state.rightShoulderZ = -0.24 * crouch + 1.06 * howl + 0.42 * brace;
      state.rightShoulderY = -0.32 * crouch + 0.38 * howl;
      state.rightElbowX = -1.32 * crouch - 0.16 * howl - 0.52 * brace;
      state.rightWristX = -0.28 * crouch + 0.44 * howl;
      state.rightWristY = -0.24 * crouch + 0.36 * howl;
      state.leftShoulderX = -0.78 * crouch - 0.96 * howl + 0.24 * brace;
      state.leftShoulderZ = 0.24 * crouch - 1.06 * howl - 0.42 * brace;
      state.leftShoulderY = 0.32 * crouch - 0.38 * howl;
      state.leftElbowX = -1.32 * crouch - 0.16 * howl - 0.52 * brace;
      state.leftWristX = -0.28 * crouch + 0.44 * howl;
      state.leftWristY = 0.24 * crouch - 0.36 * howl;
      state.transformAuraBoost = Math.max(crouch * 0.65, howl * 1.80, brace * 1.15);
      state.targetSlashLight = Math.max(crouch * 0.7, howl * 1.6, brace * 1.2) * 5.2;
      rig.slashLight.color.setHex(0xe11d48);
      if (state.skillBeatsFired === 0 && p >= 0.22) {
        state.skillBeatsFired = 1;
        emitBeat('wolf_roar_moon', 0);
      }
      if (state.skillBeatsFired === 1 && p >= 0.48) {
        state.skillBeatsFired = 2;
        emitBeat('wolf_roar_burst', 1);
      }
      if (state.skillBeatsFired === 2 && p >= 0.76) {
        state.skillBeatsFired = 3;
        emitBeat('wolf_roar_aftershock', 2);
      }
    }
  }

  if (p >= 1) {
    state.skillFinished = true;
    state.shieldHiddenForThrow = false;
    state.refreshVisibilityNeeded = true;
  }
}
