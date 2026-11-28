import * as THREE from 'three';
import { CosmicTrack, TrackSample } from './track';
import { AIRacerProfile, CarModelId, DIFFICULTY_SPEEDS_KMH, Difficulty, PowerUpType } from './types';

export interface CarSimState {
  id: string;
  name: string;
  number: string;
  colorHex: string;
  modelId: CarModelId;
  isPlayer: boolean;
  s: number;
  d: number;
  speedMps: number;
  lateralVel: number;
  yawOffset: number;
  rollOffset: number;
  nitro: number;
  shield: number; // 0..100
  shieldBrokenTimer: number; // > 0 => slowed for 2s, then recharges to 50
  shieldImmuneTimer: number; // > 0 => Shield power-up active
  heldPowerUp: PowerUpType | null;
  turboPowerTimer: number;
  empSlowTimer: number;
  isBoosting: boolean;
  boostPadTimer: number;
  isDrifting: boolean;
  isSlipstreaming: boolean;
  steerVisual: number;

  // Lap & race progress
  lap: number;
  sectorMask: number;
  totalProgress: number;
  currentLapStartTimeMs: number;
  bestLapMs: number | null;
  finishTimeMs: number | null;
  finished: boolean;

  // AI state
  aiProfile?: AIRacerProfile;
  aiTargetLane?: number;
  aiLaneTimer?: number;
  aiNitroCooldown?: number;
  aiNitroTimer?: number;
  aiBlockCooldown?: number;
  aiBlockTimer?: number;
  aiBlockTargetD?: number;
}

export class AIController {
  private readonly lookAheadFar: TrackSample = {
    s: 0,
    position: new THREE.Vector3(),
    tangent: new THREE.Vector3(),
    right: new THREE.Vector3(),
    up: new THREE.Vector3(),
    curvature: 0,
    bankAngle: 0,
  };

  private readonly lookAheadNear: TrackSample = {
    s: 0,
    position: new THREE.Vector3(),
    tangent: new THREE.Vector3(),
    right: new THREE.Vector3(),
    up: new THREE.Vector3(),
    curvature: 0,
    bankAngle: 0,
  };

  public updateAICar(
    car: CarSimState,
    allCars: CarSimState[],
    playerCar: CarSimState,
    track: CosmicTrack,
    difficulty: Difficulty,
    dt: number
  ): {
    steer: number;
    throttle: number;
    brake: number;
    useNitro: boolean;
    drift: boolean;
    usePowerUp: boolean;
  } {
    const profile = car.aiProfile!;
    const speedBounds = DIFFICULTY_SPEEDS_KMH[difficulty];
    const baseTopKmh = THREE.MathUtils.lerp(
      speedBounds.min,
      speedBounds.max,
      profile.skillFactor
    );

    // Minimal rubber-banding (±5 km/h max) so races feel genuine
    const gapToPlayer = car.totalProgress - playerCar.totalProgress;
    let rubberAdjust = 0;
    if (gapToPlayer < -240) {
      rubberAdjust = difficulty === 'hard' ? 5 : 4;
    } else if (gapToPlayer > 280) {
      rubberAdjust = difficulty === 'easy' ? -6 : -4;
    }

    const effectiveTopMps = (baseTopKmh + rubberAdjust) / 3.6;

    // Dual-distance lookahead for sharp corner braking + apex racing lines
    const farDist = 48 + car.speedMps * 0.95;
    track.sampleAt(car.s + farDist, this.lookAheadFar);
    track.sampleAt(car.s + 18, this.lookAheadNear);

    const farCurv = Math.abs(this.lookAheadFar.curvature);
    const nearCurv = Math.abs(this.lookAheadNear.curvature);
    const peakCurv = Math.max(farCurv, nearCurv);

    // Corner braking speed target for sharp bends
    let targetSpeedMps = effectiveTopMps;
    if (peakCurv > 0.0028) {
      const cornerSkill =
        profile.personality === 'smooth'
          ? 0.92
          : profile.personality === 'aggressive'
            ? 0.89
            : 0.86;
      const penalty = THREE.MathUtils.clamp((peakCurv - 0.0028) * 95, 0, 0.45);
      targetSpeedMps *= 1 - penalty * (1.15 - cornerSkill * 0.3);
    }

    // Optimal racing line: outside entry -> tight inside apex -> outside exit
    let desiredLane = profile.preferredLane * track.halfWidth;
    if (farCurv > 0.0022) {
      const apexSign = Math.sign(this.lookAheadFar.curvature);
      desiredLane = apexSign * track.halfWidth * 0.62;
    } else if (nearCurv > 0.0022) {
      const apexSign = Math.sign(this.lookAheadNear.curvature);
      desiredLane = apexSign * track.halfWidth * 0.56;
    }

    // Seek slipstream behind a car ahead when on straights
    let slipstreamTargetD: number | null = null;
    if (peakCurv < 0.0025) {
      for (const other of allCars) {
        if (other.id === car.id) continue;
        let ds = other.s - car.s;
        if (ds > track.length * 0.5) ds -= track.length;
        if (ds < -track.length * 0.5) ds += track.length;
        if (ds > 10 && ds < 42 && Math.abs(other.d - car.d) < 4.5) {
          slipstreamTargetD = other.d;
          break;
        }
      }
    }
    if (slipstreamTargetD !== null) {
      desiredLane = THREE.MathUtils.lerp(desiredLane, slipstreamTargetD, 0.55);
    }

    // Seek recharge pad if shield low, pickup if empty, or boost pad
    if (car.shield < 60) {
      for (const pad of track.rechargePads) {
        const ds = (pad.s - car.s + track.length) % track.length;
        if (ds > 6 && ds < 75 && Math.abs(pad.d - desiredLane) < 6.5) {
          desiredLane = pad.d;
          break;
        }
      }
    } else if (!car.heldPowerUp) {
      for (const p of track.pickups) {
        if (p.respawnTimer > 0) continue;
        const ds = (p.s - car.s + track.length) % track.length;
        if (ds > 6 && ds < 65 && Math.abs(p.d - desiredLane) < 6.0) {
          desiredLane = p.d;
          break;
        }
      }
    } else {
      for (const pad of track.boostPads) {
        const ds = (pad.s - car.s + track.length) % track.length;
        if (ds > 6 && ds < 65 && Math.abs(pad.d - desiredLane) < 5.5) {
          desiredLane = pad.d;
          break;
        }
      }
    }

    // One fair blocking move when a faster car is closing from behind
    car.aiBlockCooldown = Math.max(0, (car.aiBlockCooldown ?? 0) - dt);
    car.aiBlockTimer = Math.max(0, (car.aiBlockTimer ?? 0) - dt);

    if ((car.aiBlockTimer ?? 0) <= 0 && (car.aiBlockCooldown ?? 0) <= 0 && peakCurv < 0.003) {
      for (const other of allCars) {
        if (other.id === car.id) continue;
        let ds = car.s - other.s; // positive when other is behind
        if (ds > track.length * 0.5) ds -= track.length;
        if (ds < -track.length * 0.5) ds += track.length;
        if (
          ds > 4 &&
          ds < 20 &&
          other.speedMps > car.speedMps + 1.5 &&
          Math.abs(other.d - car.d) < 4.5 &&
          Math.abs(other.d - car.d) > 1.2
        ) {
          car.aiBlockTargetD = THREE.MathUtils.clamp(
            other.d,
            -track.halfWidth + 2.6,
            track.halfWidth - 2.6
          );
          car.aiBlockTimer = 1.1;
          car.aiBlockCooldown = 7.5;
          break;
        }
      }
    }

    if ((car.aiBlockTimer ?? 0) > 0 && car.aiBlockTargetD !== undefined) {
      desiredLane = car.aiBlockTargetD;
    }

    // Avoid space debris hazards smoothly
    const safeMaxD = track.halfWidth - 2.2;
    let avoidOffset = 0;
    for (const h of track.hazards) {
      const ds = (h.s - car.s + track.length) % track.length;
      if (ds > 2 && ds < 85) {
        const dd = h.d - desiredLane;
        if (Math.abs(dd) < h.radius + 2.6) {
          // Shift to the wide open half of the track
          const safeSide = h.d >= 0 ? -1 : 1;
          desiredLane = safeSide * (track.halfWidth * 0.45);
        }
      }
    }

    // Overtake & side-by-side car avoidance
    let carAheadClose = false;
    for (const other of allCars) {
      if (other.id === car.id) continue;
      let ds = other.s - car.s;
      if (ds > track.length * 0.5) ds -= track.length;
      if (ds < -track.length * 0.5) ds += track.length;

      const dd = other.d - car.d;

      if (ds > 0 && ds < 26 && Math.abs(dd) < 3.4) {
        carAheadClose = true;
        const spaceRight = track.halfWidth - 2.2 - other.d;
        const spaceLeft = other.d - (-track.halfWidth + 2.2);
        const passDir = spaceRight > spaceLeft ? 1 : -1;
        avoidOffset += passDir * 4.8 * (1 - ds / 26);
      }

      if (Math.abs(ds) < 6 && Math.abs(dd) < 2.8) {
        avoidOffset += (dd >= 0 ? -1 : 1) * 2.6;
      }
    }

    const targetD = THREE.MathUtils.clamp(desiredLane + avoidOffset, -safeMaxD, safeMaxD);
    const dError = targetD - car.d;
    const steer = THREE.MathUtils.clamp(dError * 0.36 - car.lateralVel * 0.08, -1, 1);

    // Smart AI nitro usage (bursts for ~1.4s on straightaways)
    car.aiNitroCooldown = Math.max(0, (car.aiNitroCooldown ?? 0) - dt);
    car.aiNitroTimer = Math.max(0, (car.aiNitroTimer ?? 0) - dt);

    const straightEnough = farCurv < 0.0025 && nearCurv < 0.0025;
    if (
      !car.finished &&
      car.shieldBrokenTimer <= 0 &&
      car.aiNitroTimer <= 0 &&
      car.aiNitroCooldown <= 0 &&
      car.nitro > 45 &&
      straightEnough &&
      (profile.personality === 'aggressive' || gapToPlayer < 60 || car.isSlipstreaming)
    ) {
      car.aiNitroTimer = 1.45;
      car.aiNitroCooldown = 4.2;
    }
    if (!straightEnough || car.shieldBrokenTimer > 0) {
      car.aiNitroTimer = 0;
    }

    const useNitro = !car.finished && car.aiNitroTimer > 0 && car.nitro > 4;

    if (car.isBoosting || useNitro) {
      targetSpeedMps = Math.max(targetSpeedMps, effectiveTopMps * 1.18);
    } else if (car.isSlipstreaming && straightEnough) {
      targetSpeedMps *= 1.07;
    }

    let throttle = 1;
    let brake = 0;
    if (car.speedMps > targetSpeedMps + 1.8) {
      throttle = 0.05;
      brake = THREE.MathUtils.clamp((car.speedMps - targetSpeedMps) * 0.085, 0, 0.85);
    } else if (car.speedMps > targetSpeedMps) {
      throttle = 0.12;
    }

    const drift = nearCurv > 0.0042 && Math.abs(steer) > 0.45 && car.speedMps > 46;

    // AI power-up activation logic
    let usePowerUp = false;
    if (car.heldPowerUp === 'shield' && car.shield < 70) {
      usePowerUp = true;
    } else if (car.heldPowerUp === 'turbo' && farCurv < 0.0024 && nearCurv < 0.0024) {
      usePowerUp = true;
    } else if (car.heldPowerUp === 'emp' && (carAheadClose || gapToPlayer > 0)) {
      // Check if any car is ahead within 140m
      for (const other of allCars) {
        if (other.id === car.id) continue;
        let ds = other.s - car.s;
        if (ds < -track.length * 0.5) ds += track.length;
        if (ds > 4 && ds < 140) {
          usePowerUp = true;
          break;
        }
      }
    }

    return { steer, throttle, brake, useNitro, drift, usePowerUp };
  }
}
