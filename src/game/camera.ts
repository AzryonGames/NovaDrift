import * as THREE from 'three';
import { CameraMode } from './types';

export class RaceCameraController {
  public readonly camera: THREE.PerspectiveCamera;
  public mode: CameraMode = 'chase';

  private readonly baseFov = 64;
  private readonly currentPos = new THREE.Vector3(0, 5, 12);
  private readonly currentLookAt = new THREE.Vector3(0, 1, -10);
  private currentFov = 64;
  private shakeTime = 0;
  private shakeIntensity = 0;
  private menuAngle = 0.65;
  private initialized = false;

  // Scratch vectors
  private readonly _targetPos = new THREE.Vector3();
  private readonly _targetLook = new THREE.Vector3();
  private readonly _upVec = new THREE.Vector3(0, 1, 0);

  constructor(aspect: number) {
    this.camera = new THREE.PerspectiveCamera(this.baseFov, aspect, 0.25, 4500);
  }

  public toggleMode(): CameraMode {
    this.mode = this.mode === 'chase' ? 'hood' : 'chase';
    return this.mode;
  }

  public triggerShake(intensity: number, duration = 0.25): void {
    this.shakeIntensity = Math.max(this.shakeIntensity, intensity);
    this.shakeTime = Math.max(this.shakeTime, duration);
  }

  public snapToCar(
    carPos: THREE.Vector3,
    forward: THREE.Vector3,
    up: THREE.Vector3
  ): void {
    this.currentPos
      .copy(carPos)
      .addScaledVector(forward, -9.2)
      .addScaledVector(up, 3.3);
    this.currentLookAt
      .copy(carPos)
      .addScaledVector(forward, 16)
      .addScaledVector(up, 1.1);
    this.camera.position.copy(this.currentPos);
    this.camera.up.copy(up);
    this.camera.lookAt(this.currentLookAt);
    this.initialized = true;
  }

  public updateShowroom(
    dt: number,
    elapsed: number,
    carPos: THREE.Vector3,
    screen: 'loading' | 'home' | 'garage' | 'setup' | 'howto',
    parallaxX: number,
    parallaxY: number,
    reducedMotion: boolean
  ): void {
    const isPortrait = this.camera.aspect < 0.92;
    const isCompactLandscape = !isPortrait && this.camera.aspect > 1.3 && window.innerHeight < 540;

    let radius = 6.6;
    let height = 1.8;
    let azimuth = -0.46;
    let targetFov = 45;
    let shiftRight = 0;
    let shiftUp = 0.05;

    if (screen === 'loading') {
      radius = isPortrait ? 8.2 : 7.3;
      height = 1.95;
      azimuth = -0.42;
      targetFov = 44;
      shiftRight = 0;
      shiftUp = isPortrait ? -0.45 : -0.15;
    } else if (screen === 'home') {
      radius = isPortrait ? 7.4 : isCompactLandscape ? 6.5 : 5.9;
      height = isPortrait ? 2.05 : 1.68;
      azimuth = -0.48;
      targetFov = isPortrait ? 48 : 45;
      shiftRight = isPortrait ? 0 : -1.18;
      shiftUp = isPortrait ? -1.1 : 0.06;
    } else if (screen === 'garage') {
      radius = isPortrait ? 7.8 : isCompactLandscape ? 6.8 : 6.25;
      height = isPortrait ? 2.15 : 1.82;
      azimuth = -0.35;
      targetFov = isPortrait ? 48 : 44;
      shiftRight = isPortrait ? 0 : 0.35;
      shiftUp = isPortrait ? -1.25 : -0.22;
    } else {
      // 'setup' | 'howto'
      radius = isPortrait ? 8.5 : 6.9;
      height = isPortrait ? 2.3 : 1.9;
      azimuth = -0.52;
      targetFov = isPortrait ? 50 : 46;
      shiftRight = isPortrait ? 0 : -1.85;
      shiftUp = isPortrait ? -1.55 : 0.08;
    }

    const driftAngle = reducedMotion ? 0 : Math.sin(elapsed * 0.24) * 0.08;
    const driftY = reducedMotion ? 0 : Math.cos(elapsed * 0.31) * 0.09;
    const pX = reducedMotion ? 0 : parallaxX * 0.42;
    const pY = reducedMotion ? 0 : parallaxY * 0.2;

    const finalAz = azimuth + driftAngle;
    const sinA = Math.sin(finalAz);
    const cosA = Math.cos(finalAz);

    // Camera right vector on horizontal plane for azimuth
    const rightX = cosA;
    const rightZ = -sinA;

    const camX = carPos.x + sinA * radius + rightX * pX;
    const camZ = carPos.z + cosA * radius + rightZ * pX;
    const camY = carPos.y + height + driftY + pY;

    this._targetPos.set(camX, camY, camZ);
    this._targetLook.set(
      carPos.x + rightX * shiftRight + rightX * (pX * 0.25),
      carPos.y + 0.65 + shiftUp + pY * 0.2,
      carPos.z + rightZ * shiftRight + rightZ * (pX * 0.25)
    );

    const lambda = reducedMotion ? 20 : 6.8;
    if (!this.initialized) {
      this.currentPos.copy(this._targetPos);
      this.currentLookAt.copy(this._targetLook);
      this.currentFov = targetFov;
      this.initialized = true;
    } else {
      this.currentPos.x = THREE.MathUtils.damp(this.currentPos.x, this._targetPos.x, lambda, dt);
      this.currentPos.y = THREE.MathUtils.damp(this.currentPos.y, this._targetPos.y, lambda, dt);
      this.currentPos.z = THREE.MathUtils.damp(this.currentPos.z, this._targetPos.z, lambda, dt);
      this.currentLookAt.x = THREE.MathUtils.damp(this.currentLookAt.x, this._targetLook.x, lambda * 1.15, dt);
      this.currentLookAt.y = THREE.MathUtils.damp(this.currentLookAt.y, this._targetLook.y, lambda * 1.15, dt);
      this.currentLookAt.z = THREE.MathUtils.damp(this.currentLookAt.z, this._targetLook.z, lambda * 1.15, dt);
    }

    this.currentFov = THREE.MathUtils.damp(this.currentFov, targetFov, lambda, dt);
    if (Math.abs(this.camera.fov - this.currentFov) > 0.04) {
      this.camera.fov = this.currentFov;
      this.camera.updateProjectionMatrix();
    }

    this.camera.position.copy(this.currentPos);
    this.camera.up.set(0, 1, 0);
    this.camera.lookAt(this.currentLookAt);
  }

  public updateRace(
    dt: number,
    carPos: THREE.Vector3,
    forward: THREE.Vector3,
    right: THREE.Vector3,
    up: THREE.Vector3,
    speedKmh: number,
    isBoosting: boolean,
    lateralSlideAngle: number
  ): void {
    const speedRatio = THREE.MathUtils.clamp(speedKmh / 400, 0, 1);

    if (this.mode === 'chase') {
      const distBack = 8.4 + speedRatio * 1.4 + (isBoosting ? 0.9 : 0);
      const heightUp = 2.85 + speedRatio * 0.3;

      this._targetPos
        .copy(carPos)
        .addScaledVector(forward, -distBack)
        .addScaledVector(up, heightUp)
        .addScaledVector(right, lateralSlideAngle * 1.1);

      this._targetLook
        .copy(carPos)
        .addScaledVector(forward, 18)
        .addScaledVector(up, 1.05);

      const posLambda = 11.5;
      const lookLambda = 15.0;
      this.currentPos.x = THREE.MathUtils.damp(this.currentPos.x, this._targetPos.x, posLambda, dt);
      this.currentPos.y = THREE.MathUtils.damp(this.currentPos.y, this._targetPos.y, posLambda, dt);
      this.currentPos.z = THREE.MathUtils.damp(this.currentPos.z, this._targetPos.z, posLambda, dt);

      this.currentLookAt.x = THREE.MathUtils.damp(this.currentLookAt.x, this._targetLook.x, lookLambda, dt);
      this.currentLookAt.y = THREE.MathUtils.damp(this.currentLookAt.y, this._targetLook.y, lookLambda, dt);
      this.currentLookAt.z = THREE.MathUtils.damp(this.currentLookAt.z, this._targetLook.z, lookLambda, dt);

      this._upVec.x = THREE.MathUtils.damp(this._upVec.x, up.x * 0.65, 7, dt);
      this._upVec.y = THREE.MathUtils.damp(this._upVec.y, up.y * 0.65 + 0.35, 7, dt);
      this._upVec.z = THREE.MathUtils.damp(this._upVec.z, up.z * 0.65, 7, dt);
      this._upVec.normalize();
    } else {
      // Cockpit-hood camera: low forward hood view with nose & road rush
      this._targetPos
        .copy(carPos)
        .addScaledVector(forward, 0.35)
        .addScaledVector(up, 1.28);

      this._targetLook
        .copy(carPos)
        .addScaledVector(forward, 26)
        .addScaledVector(up, 0.9);

      this.currentPos.copy(this._targetPos);
      this.currentLookAt.x = THREE.MathUtils.damp(this.currentLookAt.x, this._targetLook.x, 20, dt);
      this.currentLookAt.y = THREE.MathUtils.damp(this.currentLookAt.y, this._targetLook.y, 20, dt);
      this.currentLookAt.z = THREE.MathUtils.damp(this.currentLookAt.z, this._targetLook.z, 20, dt);

      this._upVec.copy(up);
    }

    // Dynamic FOV widening with speed + boost
    const targetFov = this.baseFov + speedRatio * 18 + (isBoosting ? 9 : 0);
    this.currentFov = THREE.MathUtils.damp(this.currentFov, targetFov, 7, dt);
    if (Math.abs(this.camera.fov - this.currentFov) > 0.05) {
      this.camera.fov = this.currentFov;
      this.camera.updateProjectionMatrix();
    }

    // Apply position + nitro/impact shake
    this.camera.position.copy(this.currentPos);
    if (isBoosting) {
      const nShake = 0.065;
      this.camera.position.addScaledVector(right, (Math.random() - 0.5) * nShake);
      this.camera.position.addScaledVector(up, (Math.random() - 0.5) * nShake);
    }
    if (this.shakeTime > 0) {
      this.shakeTime = Math.max(0, this.shakeTime - dt);
      const decay = this.shakeTime > 0 ? this.shakeIntensity : 0;
      this.camera.position.addScaledVector(right, (Math.random() - 0.5) * decay);
      this.camera.position.addScaledVector(up, (Math.random() - 0.5) * decay);
      if (this.shakeTime === 0) this.shakeIntensity = 0;
    }

    this.camera.up.copy(this._upVec);
    this.camera.lookAt(this.currentLookAt);
  }

  public resize(aspect: number): void {
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();
  }
}
