import * as THREE from 'three';
import { PALETTE } from './types';

interface Particle {
  active: boolean;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  color: THREE.Color;
  life: number;
  maxLife: number;
  scale: number;
}

export class CosmicEffects {
  public readonly envGroup = new THREE.Group();
  public readonly fxGroup = new THREE.Group();

  private readonly disposables: Array<{ dispose: () => void }> = [];
  private asteroidsMesh: THREE.InstancedMesh | null = null;
  private asteroidData: Array<{
    pos: THREE.Vector3;
    rot: THREE.Euler;
    rotVel: THREE.Vector3;
    scale: number;
    driftSpeed: number;
  }> = [];
  private ringedPlanet: THREE.Group | null = null;
  private nebulaMesh: THREE.Mesh | null = null;

  // Pooled particles (InstancedMesh)
  private readonly maxParticles = 320;
  private readonly particles: Particle[] = [];
  private particleMesh: THREE.InstancedMesh;
  private particleCursor = 0;

  // Speed lines around camera
  private speedLinesMesh: THREE.InstancedMesh;
  private readonly speedLineCount = 44;
  private readonly speedLineOffsets: Array<{ angle: number; radius: number; z: number; speed: number }> = [];

  // Scratch math
  private readonly _dummy = new THREE.Object3D();
  private readonly _camBasis = new THREE.Matrix4();
  private readonly _camPos = new THREE.Vector3();
  private readonly _camRight = new THREE.Vector3();
  private readonly _camUp = new THREE.Vector3();
  private readonly _camForward = new THREE.Vector3();

  constructor() {
    this.buildCosmicBackdrop();
    this.buildAsteroids();

    // Pooled particle mesh
    const pGeo = new THREE.BoxGeometry(0.22, 0.22, 0.48);
    const pMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.particleMesh = new THREE.InstancedMesh(pGeo, pMat, this.maxParticles);
    this.particleMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.particleMesh.frustumCulled = false;

    const zeroMat = new THREE.Matrix4().makeScale(0, 0, 0);
    const defaultColor = new THREE.Color(PALETTE.auroraTeal);
    for (let i = 0; i < this.maxParticles; i++) {
      this.particles.push({
        active: false,
        pos: new THREE.Vector3(),
        vel: new THREE.Vector3(),
        color: new THREE.Color(PALETTE.auroraTeal),
        life: 0,
        maxLife: 1,
        scale: 1,
      });
      this.particleMesh.setMatrixAt(i, zeroMat);
      this.particleMesh.setColorAt(i, defaultColor);
    }
    this.particleMesh.instanceMatrix.needsUpdate = true;
    if (this.particleMesh.instanceColor) this.particleMesh.instanceColor.needsUpdate = true;
    this.fxGroup.add(this.particleMesh);

    // Speed lines mesh
    const sGeo = new THREE.BoxGeometry(0.025, 0.025, 4.2);
    const sMat = new THREE.MeshBasicMaterial({
      color: PALETTE.offWhite,
      transparent: true,
      opacity: 0.35,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.speedLinesMesh = new THREE.InstancedMesh(sGeo, sMat, this.speedLineCount);
    this.speedLinesMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.speedLinesMesh.frustumCulled = false;
    for (let i = 0; i < this.speedLineCount; i++) {
      this.speedLineOffsets.push({
        angle: (i / this.speedLineCount) * Math.PI * 2 + Math.random() * 0.4,
        radius: 3.4 + Math.random() * 4.5,
        z: Math.random() * 26,
        speed: 40 + Math.random() * 35,
      });
      this.speedLinesMesh.setMatrixAt(i, zeroMat);
    }
    this.fxGroup.add(this.speedLinesMesh);

    this.disposables.push(pGeo, pMat, sGeo, sMat);
  }

  private createNebulaTexture(): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 1024;
    canvas.height = 512;
    const ctx = canvas.getContext('2d')!;

    // Deep midnight navy base
    const bg = ctx.createLinearGradient(0, 0, 0, 512);
    bg.addColorStop(0, '#04070E');
    bg.addColorStop(0.5, '#070B14');
    bg.addColorStop(1, '#050911');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 1024, 512);

    // Soft teal-green cosmic nebula wisps (no harsh pink/purple)
    const clouds: Array<[number, number, number, string]> = [
      [260, 220, 260, 'rgba(15, 42, 34, 0.72)'],
      [340, 200, 190, 'rgba(63, 208, 182, 0.16)'],
      [680, 270, 280, 'rgba(15, 42, 34, 0.65)'],
      [740, 240, 170, 'rgba(79, 122, 90, 0.24)'],
      [520, 180, 210, 'rgba(63, 208, 182, 0.11)'],
      [150, 310, 180, 'rgba(232, 162, 74, 0.08)'],
    ];

    for (const [cx, cy, r, col] of clouds) {
      const grad = ctx.createRadialGradient(cx, cy, r * 0.08, cx, cy, r);
      grad.addColorStop(0, col);
      grad.addColorStop(1, 'rgba(7, 11, 20, 0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 1024, 512);
    }

    // Milky subtle star dust band
    for (let i = 0; i < 600; i++) {
      const x = Math.random() * 1024;
      const y = 110 + Math.random() * 290;
      const alpha = 0.08 + Math.random() * 0.25;
      ctx.fillStyle = i % 5 === 0 ? `rgba(63, 208, 182, ${alpha})` : `rgba(233, 238, 242, ${alpha})`;
      ctx.fillRect(x, y, 1.5, 1.5);
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    this.disposables.push(tex);
    return tex;
  }

  private createPlanetTexture(): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 256;
    const ctx = canvas.getContext('2d')!;

    const grad = ctx.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0, '#0C1A24');
    grad.addColorStop(0.25, '#193C38');
    grad.addColorStop(0.48, '#3B6E5C');
    grad.addColorStop(0.65, '#1B333C');
    grad.addColorStop(0.85, '#102029');
    grad.addColorStop(1, '#081018');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 256);

    // Atmospheric bands
    for (let y = 20; y < 236; y += 6) {
      ctx.fillStyle = y % 12 === 0 ? 'rgba(63, 208, 182, 0.08)' : 'rgba(232, 162, 74, 0.05)';
      ctx.fillRect(0, y, 512, 3);
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    this.disposables.push(tex);
    return tex;
  }

  private createRingTexture(): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 16;
    const ctx = canvas.getContext('2d')!;
    const grad = ctx.createLinearGradient(0, 0, 256, 0);
    grad.addColorStop(0, 'rgba(63, 208, 182, 0)');
    grad.addColorStop(0.2, 'rgba(233, 238, 242, 0.35)');
    grad.addColorStop(0.45, 'rgba(63, 208, 182, 0.55)');
    grad.addColorStop(0.65, 'rgba(232, 162, 74, 0.3)');
    grad.addColorStop(0.82, 'rgba(79, 122, 90, 0.45)');
    grad.addColorStop(1, 'rgba(7, 11, 20, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 16);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    this.disposables.push(tex);
    return tex;
  }

  private buildCosmicBackdrop(): void {
    // 1. Nebula Sky Dome
    const skyGeo = new THREE.SphereGeometry(2800, 32, 20);
    const skyMat = new THREE.MeshBasicMaterial({
      map: this.createNebulaTexture(),
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
    });
    this.nebulaMesh = new THREE.Mesh(skyGeo, skyMat);
    this.envGroup.add(this.nebulaMesh);
    this.disposables.push(skyGeo, skyMat);

    // 2. Layered Starfield (Points + Instanced bright beacon stars)
    const starCount = 2600;
    const positions = new Float32Array(starCount * 3);
    const colors = new Float32Array(starCount * 3);
    const cWhite = new THREE.Color(PALETTE.offWhite);
    const cTeal = new THREE.Color(PALETTE.auroraTeal);
    const cAmber = new THREE.Color(PALETTE.warmAmber);
    const cTmp = new THREE.Color();

    for (let i = 0; i < starCount; i++) {
      const r = 1350 + Math.random() * 1200;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      positions[i * 3 + 1] = r * Math.cos(phi);
      positions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);

      const pick = Math.random();
      if (pick < 0.72) cTmp.copy(cWhite);
      else if (pick < 0.88) cTmp.copy(cTeal);
      else cTmp.copy(cAmber);

      const dim = 0.5 + Math.random() * 0.5;
      colors[i * 3] = cTmp.r * dim;
      colors[i * 3 + 1] = cTmp.g * dim;
      colors[i * 3 + 2] = cTmp.b * dim;
    }

    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    starGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    const starMat = new THREE.PointsMaterial({
      size: 4.5,
      sizeAttenuation: true,
      vertexColors: true,
      transparent: true,
      opacity: 0.9,
      fog: false,
    });
    const stars = new THREE.Points(starGeo, starMat);
    this.envGroup.add(stars);
    this.disposables.push(starGeo, starMat);

    // 3. Large Ringed Planet
    const planetGroup = new THREE.Group();
    planetGroup.position.set(1150, 420, -1450);

    const planetGeo = new THREE.SphereGeometry(260, 40, 28);
    const planetMat = new THREE.MeshStandardMaterial({
      map: this.createPlanetTexture(),
      roughness: 0.78,
      metalness: 0.08,
      fog: false,
    });
    const planetMesh = new THREE.Mesh(planetGeo, planetMat);
    planetGroup.add(planetMesh);

    // Planet Rings
    const ringGeo = new THREE.RingGeometry(330, 560, 64, 1);
    // Remap radial UVs for ring texture
    const posAttr = ringGeo.attributes.position;
    const uvAttr = ringGeo.attributes.uv;
    const v3 = new THREE.Vector3();
    for (let i = 0; i < posAttr.count; i++) {
      v3.fromBufferAttribute(posAttr, i);
      const u = (v3.length() - 330) / (560 - 330);
      uvAttr.setXY(i, u, 0.5);
    }
    ringGeo.rotateX(Math.PI / 2);

    const ringMat = new THREE.MeshBasicMaterial({
      map: this.createRingTexture(),
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
      fog: false,
    });
    const ringMesh = new THREE.Mesh(ringGeo, ringMat);
    ringMesh.rotation.set(0.32, 0.1, -0.38);
    planetGroup.add(ringMesh);

    this.ringedPlanet = planetGroup;
    this.envGroup.add(planetGroup);
    this.disposables.push(planetGeo, planetMat, ringGeo, ringMat);

    // 4. Distant Warm Sun + Rim Halo
    const sunGroup = new THREE.Group();
    sunGroup.position.set(-1400, 520, -1600);

    const sunGeo = new THREE.SphereGeometry(95, 24, 20);
    const sunMat = new THREE.MeshBasicMaterial({
      color: 0xf7cfa0,
      fog: false,
    });
    const sunMesh = new THREE.Mesh(sunGeo, sunMat);
    sunGroup.add(sunMesh);

    const haloGeo = new THREE.SphereGeometry(155, 24, 20);
    const haloMat = new THREE.MeshBasicMaterial({
      color: PALETTE.warmAmber,
      transparent: true,
      opacity: 0.22,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
    });
    const haloMesh = new THREE.Mesh(haloGeo, haloMat);
    sunGroup.add(haloMesh);

    this.envGroup.add(sunGroup);
    this.disposables.push(sunGeo, sunMat, haloGeo, haloMat);
  }

  private buildAsteroids(): void {
    const count = 90;
    const astGeo = new THREE.DodecahedronGeometry(1, 1);
    // Perturb vertices slightly for organic rocky silhouette
    const pos = astGeo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i);
      const vy = pos.getY(i);
      const vz = pos.getZ(i);
      const n = 0.82 + 0.34 * Math.sin(vx * 3.1 + vy * 2.3 + vz * 4.7);
      pos.setXYZ(i, vx * n, vy * n, vz * n);
    }
    astGeo.computeVertexNormals();

    const astMat = new THREE.MeshStandardMaterial({
      color: 0x3b444f,
      roughness: 0.85,
      metalness: 0.25,
    });

    const mesh = new THREE.InstancedMesh(astGeo, astMat, count);
    mesh.frustumCulled = false;

    const c1 = new THREE.Color(0x2d3540);
    const c2 = new THREE.Color(0x46544c);
    const cTmp = new THREE.Color();

    for (let i = 0; i < count; i++) {
      // Spread around and outside the track perimeter
      const angle = (i / count) * Math.PI * 2 + Math.random() * 0.3;
      const dist = 380 + Math.random() * 680;
      const x = 180 + Math.cos(angle) * dist;
      const z = Math.sin(angle) * dist;
      const y = (Math.random() - 0.5) * 280;
      const scale = 3.5 + Math.random() * 14;

      this.asteroidData.push({
        pos: new THREE.Vector3(x, y, z),
        rot: new THREE.Euler(Math.random() * 6, Math.random() * 6, Math.random() * 6),
        rotVel: new THREE.Vector3(
          (Math.random() - 0.5) * 0.25,
          (Math.random() - 0.5) * 0.25,
          (Math.random() - 0.5) * 0.25
        ),
        scale,
        driftSpeed: 1.5 + Math.random() * 3.5,
      });

      cTmp.copy(c1).lerp(c2, Math.random());
      mesh.setColorAt(i, cTmp);
    }
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;

    this.asteroidsMesh = mesh;
    this.envGroup.add(mesh);
    this.disposables.push(astGeo, astMat);
  }

  public spawnParticle(
    pos: THREE.Vector3,
    vel: THREE.Vector3,
    colorHex: number,
    maxLife: number,
    scale: number
  ): void {
    const p = this.particles[this.particleCursor];
    this.particleCursor = (this.particleCursor + 1) % this.maxParticles;

    p.active = true;
    p.pos.copy(pos);
    p.vel.copy(vel);
    p.color.setHex(colorHex);
    p.life = maxLife;
    p.maxLife = maxLife;
    p.scale = scale;
  }

  public update(
    dt: number,
    elapsed: number,
    camera: THREE.Camera,
    playerSpeedKmh: number,
    isBoosting: boolean
  ): void {
    // Slowly rotate planet & nebula
    if (this.ringedPlanet) {
      this.ringedPlanet.children[0].rotation.y = elapsed * 0.015;
    }
    if (this.nebulaMesh) {
      this.nebulaMesh.rotation.y = elapsed * 0.004;
    }

    // Drift asteroids
    if (this.asteroidsMesh) {
      for (let i = 0; i < this.asteroidData.length; i++) {
        const a = this.asteroidData[i];
        a.rot.x += a.rotVel.x * dt;
        a.rot.y += a.rotVel.y * dt;
        a.rot.z += a.rotVel.z * dt;
        a.pos.y += Math.sin(elapsed * 0.2 + i) * a.driftSpeed * 0.08 * dt;

        this._dummy.position.copy(a.pos);
        this._dummy.rotation.copy(a.rot);
        this._dummy.scale.setScalar(a.scale);
        this._dummy.updateMatrix();
        this.asteroidsMesh.setMatrixAt(i, this._dummy.matrix);
      }
      this.asteroidsMesh.instanceMatrix.needsUpdate = true;
    }

    // Update pooled particles
    let colorDirty = false;
    for (let i = 0; i < this.maxParticles; i++) {
      const p = this.particles[i];
      if (!p.active) continue;

      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        this._dummy.position.set(0, -9999, 0);
        this._dummy.scale.setScalar(0);
        this._dummy.updateMatrix();
        this.particleMesh.setMatrixAt(i, this._dummy.matrix);
        continue;
      }

      p.pos.addScaledVector(p.vel, dt);
      const t = p.life / p.maxLife;
      const s = p.scale * t;

      this._dummy.position.copy(p.pos);
      this._dummy.rotation.set(0, 0, 0);
      this._dummy.scale.set(s, s, s * 1.4);
      this._dummy.updateMatrix();
      this.particleMesh.setMatrixAt(i, this._dummy.matrix);
      this.particleMesh.setColorAt(i, p.color);
      colorDirty = true;
    }
    this.particleMesh.instanceMatrix.needsUpdate = true;
    if (colorDirty && this.particleMesh.instanceColor) {
      this.particleMesh.instanceColor.needsUpdate = true;
    }

    // Speed lines around camera at high speed or nitro
    const speedIntensity = THREE.MathUtils.clamp((playerSpeedKmh - 210) / 170, 0, 1);
    const activeLineRatio = isBoosting ? Math.max(0.85, speedIntensity) : speedIntensity;

    camera.updateMatrixWorld();
    this._camPos.setFromMatrixPosition(camera.matrixWorld);
    this._camBasis.extractRotation(camera.matrixWorld);
    this._camRight.set(1, 0, 0).applyMatrix4(this._camBasis);
    this._camUp.set(0, 1, 0).applyMatrix4(this._camBasis);
    this._camForward.set(0, 0, -1).applyMatrix4(this._camBasis);

    const visibleCount = Math.floor(activeLineRatio * this.speedLineCount);
    for (let i = 0; i < this.speedLineCount; i++) {
      if (i >= visibleCount) {
        this._dummy.scale.setScalar(0);
        this._dummy.updateMatrix();
        this.speedLinesMesh.setMatrixAt(i, this._dummy.matrix);
        continue;
      }

      const sl = this.speedLineOffsets[i];
      sl.z -= sl.speed * (1 + activeLineRatio) * dt;
      if (sl.z < 1) sl.z += 25;

      const lx = Math.cos(sl.angle) * sl.radius;
      const ly = Math.sin(sl.angle) * sl.radius * 0.72;

      this._dummy.position
        .copy(this._camPos)
        .addScaledVector(this._camForward, sl.z)
        .addScaledVector(this._camRight, lx)
        .addScaledVector(this._camUp, ly);
      this._dummy.quaternion.setFromRotationMatrix(this._camBasis);
      this._dummy.scale.set(1, 1, 0.7 + activeLineRatio * 1.1);
      this._dummy.updateMatrix();
      this.speedLinesMesh.setMatrixAt(i, this._dummy.matrix);
    }
    this.speedLinesMesh.instanceMatrix.needsUpdate = true;
  }

  public dispose(): void {
    for (const d of this.disposables) {
      d.dispose();
    }
    this.disposables.length = 0;
  }
}
