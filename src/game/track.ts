import * as THREE from 'three';
import { PALETTE, PowerUpType, RACE_CONFIG, TrackId } from './types';

export interface TrackSample {
  s: number;
  position: THREE.Vector3;
  tangent: THREE.Vector3;
  right: THREE.Vector3;
  up: THREE.Vector3;
  curvature: number;
  bankAngle: number;
}

export interface BoostPad {
  s: number;
  d: number;
  halfWidth: number;
  halfLength: number;
}

export interface RechargePad {
  s: number;
  d: number;
  halfWidth: number;
  halfLength: number;
}

export interface SpaceHazard {
  id: number;
  s: number;
  baseD: number;
  ampD: number;
  freq: number;
  phase: number;
  d: number; // current lateral position
  radius: number;
  mesh: THREE.Group;
}

export interface PowerUpPickup {
  id: number;
  s: number;
  d: number;
  type: PowerUpType;
  respawnTimer: number;
  mesh: THREE.Mesh;
}

const MINIMAP_CACHE = new Map<TrackId, { x: number; y: number }[]>();

function buildCurveForTrack(trackId: TrackId, targetLength: number): THREE.CatmullRomCurve3 {
  let circuitPts: THREE.Vector3[];

  if (trackId === 'solaris') {
    // Circuit 2: Solaris Apex (3 sharp switchbacks + banked elevation ridge)
    circuitPts = [
      new THREE.Vector3(0, 0, 200),
      new THREE.Vector3(0, 0, -230),
      new THREE.Vector3(18, 6, -420),     // Sharp hairpin 1 entry
      new THREE.Vector3(145, 16, -470),   // Sharp hairpin 1 apex
      new THREE.Vector3(210, 22, -310),   // Exit into S
      new THREE.Vector3(380, 14, -490),   // Fast ridge climb
      new THREE.Vector3(590, 26, -430),   // High east hairpin
      new THREE.Vector3(640, 10, -210),
      new THREE.Vector3(440, -10, -40),   // Sharp switchback 2
      new THREE.Vector3(620, -14, 150),
      new THREE.Vector3(580, 4, 420),     // South-east sweep
      new THREE.Vector3(330, 20, 580),
      new THREE.Vector3(120, 12, 410),    // Sharp switchback 3
      new THREE.Vector3(-80, 10, 560),
      new THREE.Vector3(-185, 4, 430),
      new THREE.Vector3(-24, 0, 325),
    ];
  } else if (trackId === 'eclipse') {
    // Circuit 3: Eclipse Gauntlet (tight double-apex hairpins + long fast straight)
    circuitPts = [
      new THREE.Vector3(0, 0, 210),
      new THREE.Vector3(0, 0, -260),
      new THREE.Vector3(30, 10, -540),    // High speed entry
      new THREE.Vector3(190, 18, -620),   // Sharp hairpin 1
      new THREE.Vector3(230, 12, -410),
      new THREE.Vector3(380, 4, -360),
      new THREE.Vector3(540, -8, -480),   // Tight corner 2
      new THREE.Vector3(690, -14, -320),
      new THREE.Vector3(730, -4, 40),     // Long east straightaway
      new THREE.Vector3(700, 12, 380),
      new THREE.Vector3(480, 22, 590),    // Double apex final sector
      new THREE.Vector3(240, 16, 480),
      new THREE.Vector3(110, 10, 620),    // Sharp hairpin 3
      new THREE.Vector3(-120, 8, 560),
      new THREE.Vector3(-150, 4, 390),
      new THREE.Vector3(-22, 0, 320),
    ];
  } else {
    // Circuit 1: Meridian Spiral (2 sharp hairpins + technical S-chicane)
    circuitPts = [
      new THREE.Vector3(0, 0, 200),
      new THREE.Vector3(0, 0, -240),
      new THREE.Vector3(45, 8, -470),
      new THREE.Vector3(195, 20, -560),   // Sharp turn 1
      new THREE.Vector3(290, 22, -370),
      new THREE.Vector3(510, 18, -510),
      new THREE.Vector3(720, 4, -310),
      new THREE.Vector3(700, -14, -10),
      new THREE.Vector3(460, -16, 120),   // Tight chicane bend
      new THREE.Vector3(650, -4, 340),
      new THREE.Vector3(530, 16, 590),
      new THREE.Vector3(260, 26, 660),
      new THREE.Vector3(-40, 14, 570),    // Sharp turn 3
      new THREE.Vector3(-145, 4, 430),
      new THREE.Vector3(-18, 0, 325),
    ];
  }

  const tempCurve = new THREE.CatmullRomCurve3(circuitPts, true, 'catmullrom', 0.45);
  const rawLen = tempCurve.getLength();
  const scale = targetLength / rawLen;
  const scaledPts = circuitPts.map((p) => p.clone().multiplyScalar(scale));
  return new THREE.CatmullRomCurve3(scaledPts, true, 'catmullrom', 0.45);
}

export function getTrackMinimapPath(trackId: TrackId): { x: number; y: number }[] {
  const cached = MINIMAP_CACHE.get(trackId);
  if (cached) return cached;

  const curve = buildCurveForTrack(trackId, RACE_CONFIG.trackLengthMeters);
  const pts: THREE.Vector3[] = [];
  const steps = 128;
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;

  for (let i = 0; i < steps; i++) {
    const p = curve.getPointAt(i / steps);
    pts.push(p);
    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
    if (p.z < minZ) minZ = p.z;
    if (p.z > maxZ) maxZ = p.z;
  }

  const span = Math.max(maxX - minX, maxZ - minZ) || 1;
  const padX = (span - (maxX - minX)) * 0.5;
  const padZ = (span - (maxZ - minZ)) * 0.5;

  const result = pts.map((p) => ({
    x: 0.08 + ((p.x - minX + padX) / span) * 0.84,
    y: 0.08 + ((p.z - minZ + padZ) / span) * 0.84,
  }));
  MINIMAP_CACHE.set(trackId, result);
  return result;
}

export class CosmicTrack {
  public readonly trackId: TrackId;
  public readonly curve: THREE.CatmullRomCurve3;
  public readonly length: number;
  public readonly halfWidth: number;
  public readonly samples: TrackSample[] = [];
  public readonly boostPads: BoostPad[] = [];
  public readonly rechargePads: RechargePad[] = [];
  public readonly hazards: SpaceHazard[] = [];
  public readonly pickups: PowerUpPickup[] = [];
  public readonly minimapPath: { x: number; y: number }[] = [];
  public readonly group = new THREE.Group();

  private readonly sampleCount = 2048;
  private readonly disposables: Array<{ dispose: () => void }> = [];
  private readonly animatedMaterials: THREE.MeshStandardMaterial[] = [];
  private boostChevronMat: THREE.MeshBasicMaterial | null = null;
  private rechargeMat: THREE.MeshBasicMaterial | null = null;
  private _minimapBounds: { minX: number; minZ: number; span: number; padX: number; padZ: number } | null = null;

  private readonly _tmpOut: TrackSample = {
    s: 0,
    position: new THREE.Vector3(),
    tangent: new THREE.Vector3(),
    right: new THREE.Vector3(),
    up: new THREE.Vector3(),
    curvature: 0,
    bankAngle: 0,
  };
  private readonly _tmpBasis = new THREE.Matrix4();
  private readonly _tmpNegTan = new THREE.Vector3();

  constructor(trackId: TrackId, maxAnisotropy = 4) {
    this.trackId = trackId;
    this.halfWidth = RACE_CONFIG.trackWidthMeters * 0.5;
    this.curve = this.buildNormalizedCurve(trackId, RACE_CONFIG.trackLengthMeters);
    this.length = this.curve.getLength();

    this.buildSamples();
    this.buildMinimapPath();
    this.buildPadsData();
    this.buildTrackMeshes(maxAnisotropy);
    this.buildHazardsAndPickups();
  }

  private buildNormalizedCurve(trackId: TrackId, targetLength: number): THREE.CatmullRomCurve3 {
    return buildCurveForTrack(trackId, targetLength);
  }

  private buildSamples(): void {
    const worldUp = new THREE.Vector3(0, 1, 0);
    const maxBank = THREE.MathUtils.degToRad(20);
    const N = this.sampleCount;

    const positions: THREE.Vector3[] = [];
    const tangents: THREE.Vector3[] = [];
    const rawRights: THREE.Vector3[] = [];

    for (let i = 0; i < N; i++) {
      const u = i / N;
      const pos = this.curve.getPointAt(u);
      const tan = this.curve.getTangentAt(u).normalize();
      const right = new THREE.Vector3().crossVectors(tan, worldUp).normalize();
      positions.push(pos);
      tangents.push(tan);
      rawRights.push(right);
    }

    const ds = this.length / N;
    const rawCurvatures: number[] = new Array(N).fill(0);
    const dTan = new THREE.Vector3();

    for (let i = 0; i < N; i++) {
      const prev = (i - 1 + N) % N;
      const next = (i + 1) % N;
      dTan.subVectors(tangents[next], tangents[prev]).divideScalar(2 * ds);
      rawCurvatures[i] = dTan.dot(rawRights[i]);
    }

    const smoothRadius = 16;
    const smoothCurvatures: number[] = new Array(N).fill(0);
    for (let i = 0; i < N; i++) {
      let sum = 0;
      for (let k = -smoothRadius; k <= smoothRadius; k++) {
        sum += rawCurvatures[(i + k + N) % N];
      }
      smoothCurvatures[i] = sum / (smoothRadius * 2 + 1);
    }

    for (let i = 0; i < N; i++) {
      const s = (i / N) * this.length;
      const tan = tangents[i];
      const rawRight = rawRights[i];
      const rawUp = new THREE.Vector3().crossVectors(rawRight, tan).normalize();

      const curv = rawCurvatures[i];
      const smoothCurv = smoothCurvatures[i];
      const bankAngle = THREE.MathUtils.clamp(-smoothCurv * 64, -maxBank, maxBank);

      const cosB = Math.cos(bankAngle);
      const sinB = Math.sin(bankAngle);

      const right = new THREE.Vector3()
        .addScaledVector(rawRight, cosB)
        .addScaledVector(rawUp, sinB)
        .normalize();

      const up = new THREE.Vector3().crossVectors(right, tan).normalize();

      this.samples.push({
        s,
        position: positions[i],
        tangent: tan,
        right,
        up,
        curvature: curv,
        bankAngle,
      });
    }
  }

  private buildMinimapPath(): void {
    let minX = Infinity;
    let maxX = -Infinity;
    let minZ = Infinity;
    let maxZ = -Infinity;

    for (let i = 0; i < this.samples.length; i += 8) {
      const p = this.samples[i].position;
      if (p.x < minX) minX = p.x;
      if (p.x > maxX) maxX = p.x;
      if (p.z < minZ) minZ = p.z;
      if (p.z > maxZ) maxZ = p.z;
    }

    const span = Math.max(maxX - minX, maxZ - minZ) || 1;
    const padX = (span - (maxX - minX)) * 0.5;
    const padZ = (span - (maxZ - minZ)) * 0.5;

    for (let i = 0; i < this.samples.length; i += 16) {
      const p = this.samples[i].position;
      this.minimapPath.push({
        x: 0.08 + ((p.x - minX + padX) / span) * 0.84,
        y: 0.08 + ((p.z - minZ + padZ) / span) * 0.84,
      });
    }
  }

  public worldToMinimap(pos: THREE.Vector3, out: { x: number; y: number }): void {
    if (!this._minimapBounds) {
      let minX = Infinity;
      let maxX = -Infinity;
      let minZ = Infinity;
      let maxZ = -Infinity;
      for (let i = 0; i < this.samples.length; i += 8) {
        const p = this.samples[i].position;
        if (p.x < minX) minX = p.x;
        if (p.x > maxX) maxX = p.x;
        if (p.z < minZ) minZ = p.z;
        if (p.z > maxZ) maxZ = p.z;
      }
      const span = Math.max(maxX - minX, maxZ - minZ) || 1;
      this._minimapBounds = {
        minX,
        minZ,
        span,
        padX: (span - (maxX - minX)) * 0.5,
        padZ: (span - (maxZ - minZ)) * 0.5,
      };
    }
    const b = this._minimapBounds;
    out.x = 0.08 + ((pos.x - b.minX + b.padX) / b.span) * 0.84;
    out.y = 0.08 + ((pos.z - b.minZ + b.padZ) / b.span) * 0.84;
  }

  private buildPadsData(): void {
    const boostSpecs: Array<{ frac: number; laneFrac: number }> = [
      { frac: 0.055, laneFrac: 0.0 },
      { frac: 0.19, laneFrac: -0.3 },
      { frac: 0.34, laneFrac: 0.3 },
      { frac: 0.48, laneFrac: -0.25 },
      { frac: 0.63, laneFrac: 0.3 },
      { frac: 0.78, laneFrac: -0.25 },
      { frac: 0.92, laneFrac: 0.0 },
    ];
    for (const spec of boostSpecs) {
      this.boostPads.push({
        s: spec.frac * this.length,
        d: spec.laneFrac * this.halfWidth,
        halfWidth: 2.1,
        halfLength: 6.5,
      });
    }

    const rechargeSpecs: Array<{ frac: number; laneFrac: number }> = [
      { frac: 0.12, laneFrac: 0.4 },
      { frac: 0.28, laneFrac: -0.35 },
      { frac: 0.42, laneFrac: 0.35 },
      { frac: 0.57, laneFrac: -0.4 },
      { frac: 0.72, laneFrac: 0.35 },
      { frac: 0.86, laneFrac: -0.35 },
    ];
    for (const spec of rechargeSpecs) {
      this.rechargePads.push({
        s: spec.frac * this.length,
        d: spec.laneFrac * this.halfWidth,
        halfWidth: 2.2,
        halfLength: 6.5,
      });
    }
  }

  public sampleAt(sInput: number, out: TrackSample = this._tmpOut): TrackSample {
    const L = this.length;
    const s = ((sInput % L) + L) % L;
    const fIdx = (s / L) * this.sampleCount;
    const i0 = Math.floor(fIdx) % this.sampleCount;
    const i1 = (i0 + 1) % this.sampleCount;
    const alpha = fIdx - Math.floor(fIdx);

    const a = this.samples[i0];
    const b = this.samples[i1];

    out.s = s;
    out.position.lerpVectors(a.position, b.position, alpha);
    out.tangent.lerpVectors(a.tangent, b.tangent, alpha).normalize();
    out.right.lerpVectors(a.right, b.right, alpha).normalize();
    out.up.crossVectors(out.right, out.tangent).normalize();
    out.curvature = THREE.MathUtils.lerp(a.curvature, b.curvature, alpha);
    out.bankAngle = THREE.MathUtils.lerp(a.bankAngle, b.bankAngle, alpha);

    return out;
  }

  private createRoadTexture(maxAnisotropy: number): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext('2d')!;

    ctx.fillStyle = '#12171F';
    ctx.fillRect(0, 0, 512, 512);

    for (let y = 0; y < 512; y += 8) {
      ctx.fillStyle = y % 16 === 0 ? 'rgba(255,255,255,0.012)' : 'rgba(0,0,0,0.12)';
      ctx.fillRect(0, y, 512, 4);
    }

    for (let i = 0; i < 3200; i++) {
      const x = (Math.sin(i * 12.9898) * 43758.5453) % 1;
      const y = (Math.sin(i * 78.233) * 43758.5453) % 1;
      const px = Math.abs(x) * 512;
      const py = Math.abs(y) * 512;
      ctx.fillStyle = i % 3 === 0 ? 'rgba(63,208,182,0.025)' : 'rgba(233,238,242,0.018)';
      ctx.fillRect(px, py, 2, 2);
    }

    ctx.fillStyle = 'rgba(7, 11, 20, 0.7)';
    ctx.fillRect(126, 0, 3, 512);
    ctx.fillRect(383, 0, 3, 512);

    ctx.fillStyle = 'rgba(233, 238, 242, 0.24)';
    for (let y = 24; y < 512; y += 128) {
      ctx.fillRect(170, y, 5, 64);
      ctx.fillRect(336, y, 5, 64);
    }

    ctx.fillStyle = 'rgba(63, 208, 182, 0.1)';
    ctx.fillRect(254, 0, 4, 512);

    ctx.fillStyle = 'rgba(15, 42, 34, 0.65)';
    ctx.fillRect(0, 0, 24, 512);
    ctx.fillRect(488, 0, 24, 512);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(1, 140);
    tex.anisotropy = maxAnisotropy;
    tex.needsUpdate = true;
    this.disposables.push(tex);
    return tex;
  }

  private createStartFinishTexture(maxAnisotropy: number): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 128;
    const ctx = canvas.getContext('2d')!;
    const cols = 16;
    const rows = 4;
    const cw = canvas.width / cols;
    const ch = canvas.height / rows;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const isWhite = (r + c) % 2 === 0;
        ctx.fillStyle = isWhite ? '#B8C4CE' : '#0B101A';
        ctx.fillRect(c * cw, r * ch, cw, ch);
      }
    }
    ctx.fillStyle = '#3FD0B6';
    ctx.fillRect(0, 0, 512, 8);
    ctx.fillRect(0, 120, 512, 8);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = maxAnisotropy;
    tex.needsUpdate = true;
    this.disposables.push(tex);
    return tex;
  }

  private buildTrackMeshes(maxAnisotropy: number): void {
    const N = this.sampleCount;
    const hw = this.halfWidth;
    const deckThickness = 1.6;

    const segStep = 2;
    const ringCount = N / segStep;
    const topPos = new Float32Array((ringCount + 1) * 2 * 3);
    const topUv = new Float32Array((ringCount + 1) * 2 * 2);
    const topIdx: number[] = [];

    const hullPos = new Float32Array((ringCount + 1) * 4 * 3);
    const hullIdx: number[] = [];

    for (let r = 0; r <= ringCount; r++) {
      const idx = (r * segStep) % N;
      const sample = this.samples[idx];
      const vCoord = r / ringCount;

      const tlx = sample.position.x - sample.right.x * hw;
      const tly = sample.position.y - sample.right.y * hw;
      const tlz = sample.position.z - sample.right.z * hw;

      const trx = sample.position.x + sample.right.x * hw;
      const try_ = sample.position.y + sample.right.y * hw;
      const trz = sample.position.z + sample.right.z * hw;

      const tOff = r * 6;
      topPos[tOff + 0] = tlx;
      topPos[tOff + 1] = tly;
      topPos[tOff + 2] = tlz;
      topPos[tOff + 3] = trx;
      topPos[tOff + 4] = try_;
      topPos[tOff + 5] = trz;

      const uvOff = r * 4;
      topUv[uvOff + 0] = 0;
      topUv[uvOff + 1] = vCoord;
      topUv[uvOff + 2] = 1;
      topUv[uvOff + 3] = vCoord;

      const hOff = r * 12;
      const bottomHW = hw * 0.62;
      hullPos[hOff + 0] = tlx;
      hullPos[hOff + 1] = tly - 0.05;
      hullPos[hOff + 2] = tlz;

      hullPos[hOff + 3] = trx;
      hullPos[hOff + 4] = try_ - 0.05;
      hullPos[hOff + 5] = trz;

      hullPos[hOff + 6] = sample.position.x + sample.right.x * bottomHW - sample.up.x * deckThickness;
      hullPos[hOff + 7] = sample.position.y + sample.right.y * bottomHW - sample.up.y * deckThickness;
      hullPos[hOff + 8] = sample.position.z + sample.right.z * bottomHW - sample.up.z * deckThickness;

      hullPos[hOff + 9] = sample.position.x - sample.right.x * bottomHW - sample.up.x * deckThickness;
      hullPos[hOff + 10] = sample.position.y - sample.right.y * bottomHW - sample.up.y * deckThickness;
      hullPos[hOff + 11] = sample.position.z - sample.right.z * bottomHW - sample.up.z * deckThickness;

      if (r < ringCount) {
        const a = r * 2;
        const b = a + 1;
        const c = (r + 1) * 2;
        const d = c + 1;
        topIdx.push(a, c, b, b, c, d);

        const ha = r * 4;
        const hb = ha + 4;
        hullIdx.push(ha + 1, hb + 1, ha + 2, ha + 2, hb + 1, hb + 2);
        hullIdx.push(ha + 2, hb + 2, ha + 3, ha + 3, hb + 2, hb + 3);
        hullIdx.push(ha + 3, hb + 3, ha + 0, ha + 0, hb + 3, hb + 0);
      }
    }

    const topGeo = new THREE.BufferGeometry();
    topGeo.setAttribute('position', new THREE.BufferAttribute(topPos, 3));
    topGeo.setAttribute('uv', new THREE.BufferAttribute(topUv, 2));
    topGeo.setIndex(topIdx);
    topGeo.computeVertexNormals();

    const roadTex = this.createRoadTexture(maxAnisotropy);
    const roadMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: roadTex,
      roughness: 0.75,
      metalness: 0.1,
    });
    const roadMesh = new THREE.Mesh(topGeo, roadMat);
    roadMesh.receiveShadow = true;
    this.group.add(roadMesh);
    this.disposables.push(topGeo, roadMat);

    const hullGeo = new THREE.BufferGeometry();
    hullGeo.setAttribute('position', new THREE.BufferAttribute(hullPos, 3));
    hullGeo.setIndex(hullIdx);
    hullGeo.computeVertexNormals();
    const hullMat = new THREE.MeshStandardMaterial({
      color: PALETTE.midnightNavy,
      roughness: 0.7,
      metalness: 0.4,
    });
    const hullMesh = new THREE.Mesh(hullGeo, hullMat);
    this.group.add(hullMesh);
    this.disposables.push(hullGeo, hullMat);

    this.buildEdgeRailsAndBarriers(ringCount, segStep);
    this.buildStartFinishArch(maxAnisotropy);
    this.buildBoostPadMeshes();
    this.buildRechargePadMeshes();
    this.buildLightGatesAndPylons();
  }

  private buildEdgeRailsAndBarriers(ringCount: number, segStep: number): void {
    const N = this.sampleCount;
    const hw = this.halfWidth;

    const buildStrip = (side: -1 | 1, innerOffset: number, outerOffset: number, yLow: number, yHigh: number) => {
      const pos = new Float32Array((ringCount + 1) * 2 * 3);
      const idx: number[] = [];
      for (let r = 0; r <= ringCount; r++) {
        const sIdx = (r * segStep) % N;
        const sample = this.samples[sIdx];
        const p0x = sample.position.x + sample.right.x * (side * innerOffset) + sample.up.x * yLow;
        const p0y = sample.position.y + sample.right.y * (side * innerOffset) + sample.up.y * yLow;
        const p0z = sample.position.z + sample.right.z * (side * innerOffset) + sample.up.z * yLow;

        const p1x = sample.position.x + sample.right.x * (side * outerOffset) + sample.up.x * yHigh;
        const p1y = sample.position.y + sample.right.y * (side * outerOffset) + sample.up.y * yHigh;
        const p1z = sample.position.z + sample.right.z * (side * outerOffset) + sample.up.z * yHigh;

        const o = r * 6;
        pos[o + 0] = p0x;
        pos[o + 1] = p0y;
        pos[o + 2] = p0z;
        pos[o + 3] = p1x;
        pos[o + 4] = p1y;
        pos[o + 5] = p1z;

        if (r < ringCount) {
          const a = r * 2;
          const b = a + 1;
          const c = (r + 1) * 2;
          const d = c + 1;
          if (side === 1) idx.push(a, c, b, b, c, d);
          else idx.push(a, b, c, b, d, c);
        }
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      geo.setIndex(idx);
      geo.computeVertexNormals();
      this.disposables.push(geo);
      return geo;
    };

    const railMatTeal = new THREE.MeshStandardMaterial({
      color: PALETTE.auroraTeal,
      emissive: PALETTE.auroraTeal,
      emissiveIntensity: 1.1,
      roughness: 0.4,
      metalness: 0.1,
    });
    const railMatAmber = new THREE.MeshStandardMaterial({
      color: PALETTE.warmAmber,
      emissive: PALETTE.warmAmber,
      emissiveIntensity: 1.0,
      roughness: 0.4,
      metalness: 0.1,
    });
    const barrierMat = new THREE.MeshBasicMaterial({
      color: PALETTE.auroraTeal,
      transparent: true,
      opacity: 0.1,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.disposables.push(railMatTeal, railMatAmber, barrierMat);

    this.group.add(new THREE.Mesh(buildStrip(-1, hw - 0.35, hw - 0.15, 0.03, 0.03), railMatTeal));
    this.group.add(new THREE.Mesh(buildStrip(1, hw - 0.35, hw - 0.15, 0.03, 0.03), railMatTeal));
    this.group.add(new THREE.Mesh(buildStrip(-1, hw + 0.05, hw + 0.2, 0.72, 0.82), railMatAmber));
    this.group.add(new THREE.Mesh(buildStrip(1, hw + 0.05, hw + 0.2, 0.72, 0.82), railMatAmber));
    this.group.add(new THREE.Mesh(buildStrip(-1, hw, hw + 0.05, 0.02, 0.74), barrierMat));
    this.group.add(new THREE.Mesh(buildStrip(1, hw, hw + 0.05, 0.02, 0.74), barrierMat));
  }

  private buildStartFinishArch(maxAnisotropy: number): void {
    const s0 = this.sampleAt(0);
    const basis = new THREE.Matrix4().makeBasis(s0.right, s0.up, s0.tangent.clone().negate());
    const archGroup = new THREE.Group();
    archGroup.position.copy(s0.position);
    archGroup.quaternion.setFromRotationMatrix(basis);

    const lineGeo = new THREE.PlaneGeometry(this.halfWidth * 1.92, 4.4);
    lineGeo.rotateX(-Math.PI / 2);
    const lineMat = new THREE.MeshStandardMaterial({
      map: this.createStartFinishTexture(maxAnisotropy),
      roughness: 0.75,
      metalness: 0.1,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const lineMesh = new THREE.Mesh(lineGeo, lineMat);
    lineMesh.position.y = 0.04;
    archGroup.add(lineMesh);

    const frameMat = new THREE.MeshStandardMaterial({
      color: PALETTE.charcoal,
      roughness: 0.5,
      metalness: 0.6,
    });
    const glowTealMat = new THREE.MeshStandardMaterial({
      color: PALETTE.auroraTeal,
      emissive: PALETTE.auroraTeal,
      emissiveIntensity: 1.1,
      roughness: 0.3,
    });
    const glowAmberMat = new THREE.MeshStandardMaterial({
      color: PALETTE.warmAmber,
      emissive: PALETTE.warmAmber,
      emissiveIntensity: 1.05,
      roughness: 0.3,
    });

    const pillarGeo = new THREE.BoxGeometry(1.5, 9.5, 2.2);
    const leftPillar = new THREE.Mesh(pillarGeo, frameMat);
    leftPillar.position.set(-this.halfWidth - 0.8, 4.5, 0);
    leftPillar.rotation.z = -0.1;
    archGroup.add(leftPillar);

    const rightPillar = new THREE.Mesh(pillarGeo, frameMat);
    rightPillar.position.set(this.halfWidth + 0.8, 4.5, 0);
    rightPillar.rotation.z = 0.1;
    archGroup.add(rightPillar);

    const spanGeo = new THREE.BoxGeometry(this.halfWidth * 2 + 2.6, 1.35, 2.4);
    const spanBeam = new THREE.Mesh(spanGeo, frameMat);
    spanBeam.position.set(0, 9.4, 0);
    archGroup.add(spanBeam);

    const bannerCanvas = document.createElement('canvas');
    bannerCanvas.width = 512;
    bannerCanvas.height = 96;
    const bctx = bannerCanvas.getContext('2d')!;
    bctx.fillStyle = '#070B14';
    bctx.fillRect(0, 0, 512, 96);
    bctx.strokeStyle = '#3FD0B6';
    bctx.lineWidth = 4;
    bctx.strokeRect(4, 4, 504, 88);
    bctx.fillStyle = '#CBD5DF';
    bctx.font = 'bold 42px "Chakra Petch", sans-serif';
    bctx.textAlign = 'center';
    bctx.textBaseline = 'middle';
    const label =
      this.trackId === 'solaris'
        ? 'SOLARIS APEX'
        : this.trackId === 'eclipse'
          ? 'ECLIPSE GAUNTLET'
          : 'MERIDIAN SPIRAL';
    bctx.fillText(label, 256, 49);

    const bannerTex = new THREE.CanvasTexture(bannerCanvas);
    bannerTex.colorSpace = THREE.SRGBColorSpace;
    bannerTex.anisotropy = maxAnisotropy;
    const bannerGeo = new THREE.PlaneGeometry(14, 2.4);
    const bannerMat = new THREE.MeshBasicMaterial({ map: bannerTex });
    const frontBanner = new THREE.Mesh(bannerGeo, bannerMat);
    frontBanner.position.set(0, 9.4, 1.24);
    archGroup.add(frontBanner);

    const backBanner = new THREE.Mesh(bannerGeo, bannerMat);
    backBanner.position.set(0, 9.4, -1.24);
    backBanner.rotation.y = Math.PI;
    archGroup.add(backBanner);

    const stripGeo = new THREE.BoxGeometry(0.22, 8.2, 0.35);
    const lStrip = new THREE.Mesh(stripGeo, glowTealMat);
    lStrip.position.set(-this.halfWidth + 0.05, 4.4, 0.9);
    lStrip.rotation.z = -0.1;
    archGroup.add(lStrip);

    const rStrip = new THREE.Mesh(stripGeo, glowTealMat);
    rStrip.position.set(this.halfWidth - 0.05, 4.4, 0.9);
    rStrip.rotation.z = 0.1;
    archGroup.add(rStrip);

    const topAccent = new THREE.Mesh(new THREE.BoxGeometry(this.halfWidth * 2, 0.2, 2.55), glowAmberMat);
    topAccent.position.set(0, 10.12, 0);
    archGroup.add(topAccent);

    this.group.add(archGroup);
    this.disposables.push(
      lineGeo,
      lineMat,
      frameMat,
      glowTealMat,
      glowAmberMat,
      pillarGeo,
      spanGeo,
      bannerTex,
      bannerGeo,
      bannerMat,
      stripGeo,
      topAccent.geometry
    );
  }

  private buildBoostPadMeshes(): void {
    const padCanvas = document.createElement('canvas');
    padCanvas.width = 128;
    padCanvas.height = 256;
    const ctx = padCanvas.getContext('2d')!;
    ctx.fillStyle = '#071B1A';
    ctx.fillRect(0, 0, 128, 256);

    ctx.strokeStyle = '#3FD0B6';
    ctx.lineWidth = 4;
    ctx.strokeRect(4, 4, 120, 248);

    for (let i = 0; i < 3; i++) {
      const cy = 52 + i * 74;
      ctx.beginPath();
      ctx.moveTo(20, cy + 32);
      ctx.lineTo(64, cy - 18);
      ctx.lineTo(108, cy + 32);
      ctx.lineTo(90, cy + 32);
      ctx.lineTo(64, cy + 4);
      ctx.lineTo(38, cy + 32);
      ctx.closePath();
      ctx.fillStyle = i === 0 ? '#74E3CF' : '#3FD0B6';
      ctx.fill();
    }

    const padTex = new THREE.CanvasTexture(padCanvas);
    padTex.colorSpace = THREE.SRGBColorSpace;
    padTex.wrapS = THREE.ClampToEdgeWrapping;
    padTex.wrapT = THREE.RepeatWrapping;

    const padGeo = new THREE.PlaneGeometry(4.2, 13.0);
    padGeo.rotateX(-Math.PI / 2);

    const padMat = new THREE.MeshBasicMaterial({
      map: padTex,
      transparent: true,
      opacity: 0.9,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    this.boostChevronMat = padMat;

    const instanced = new THREE.InstancedMesh(padGeo, padMat, this.boostPads.length);
    const basis = new THREE.Matrix4();
    const dummy = new THREE.Object3D();

    for (let i = 0; i < this.boostPads.length; i++) {
      const pad = this.boostPads[i];
      const s = this.sampleAt(pad.s);
      basis.makeBasis(s.right, s.up, s.tangent.clone().negate());
      dummy.position.copy(s.position).addScaledVector(s.right, pad.d).addScaledVector(s.up, 0.05);
      dummy.quaternion.setFromRotationMatrix(basis);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      instanced.setMatrixAt(i, dummy.matrix);
    }
    instanced.instanceMatrix.needsUpdate = true;
    instanced.computeBoundingSphere();
    this.group.add(instanced);
    this.disposables.push(padTex, padGeo, padMat);
  }

  private buildRechargePadMeshes(): void {
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 256;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#0B1E14';
    ctx.fillRect(0, 0, 128, 256);

    ctx.strokeStyle = '#6BCB77';
    ctx.lineWidth = 4;
    ctx.strokeRect(4, 4, 120, 248);

    // Shield plus emblems
    ctx.fillStyle = '#6BCB77';
    for (let i = 0; i < 2; i++) {
      const cy = 72 + i * 112;
      ctx.fillRect(54, cy - 26, 20, 52);
      ctx.fillRect(38, cy - 10, 52, 20);
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.RepeatWrapping;

    const padGeo = new THREE.PlaneGeometry(4.4, 13.0);
    padGeo.rotateX(-Math.PI / 2);

    const padMat = new THREE.MeshBasicMaterial({
      map: tex,
      transparent: true,
      opacity: 0.9,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    this.rechargeMat = padMat;

    const instanced = new THREE.InstancedMesh(padGeo, padMat, this.rechargePads.length);
    const basis = new THREE.Matrix4();
    const dummy = new THREE.Object3D();

    for (let i = 0; i < this.rechargePads.length; i++) {
      const pad = this.rechargePads[i];
      const s = this.sampleAt(pad.s);
      basis.makeBasis(s.right, s.up, s.tangent.clone().negate());
      dummy.position.copy(s.position).addScaledVector(s.right, pad.d).addScaledVector(s.up, 0.05);
      dummy.quaternion.setFromRotationMatrix(basis);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      instanced.setMatrixAt(i, dummy.matrix);
    }
    instanced.instanceMatrix.needsUpdate = true;
    instanced.computeBoundingSphere();
    this.group.add(instanced);
    this.disposables.push(tex, padGeo, padMat);
  }

  private buildLightGatesAndPylons(): void {
    const gateCount = 9;
    const step = this.length / (gateCount + 1);

    const archShape = new THREE.Shape();
    const outerR = this.halfWidth + 1.2;
    const innerR = this.halfWidth + 0.35;
    archShape.absarc(0, 0, outerR, 0, Math.PI, false);
    archShape.absarc(0, 0, innerR, Math.PI, 0, true);
    archShape.closePath();

    const gateGeo = new THREE.ExtrudeGeometry(archShape, {
      depth: 0.65,
      bevelEnabled: true,
      bevelThickness: 0.08,
      bevelSize: 0.08,
      bevelSegments: 2,
      curveSegments: 20,
    });
    gateGeo.translate(0, 0, -0.325);

    const gateMat = new THREE.MeshStandardMaterial({
      color: PALETTE.charcoal,
      roughness: 0.5,
      metalness: 0.6,
    });

    const ringStripGeo = new THREE.TorusGeometry(innerR - 0.05, 0.12, 8, 28, Math.PI);
    const ringStripMat = new THREE.MeshStandardMaterial({
      color: PALETTE.auroraTeal,
      emissive: PALETTE.auroraTeal,
      emissiveIntensity: 1.0,
      roughness: 0.3,
    });
    this.animatedMaterials.push(ringStripMat);

    const gateMesh = new THREE.InstancedMesh(gateGeo, gateMat, gateCount);
    const stripMesh = new THREE.InstancedMesh(ringStripGeo, ringStripMat, gateCount);
    const dummy = new THREE.Object3D();
    const basis = new THREE.Matrix4();

    for (let i = 0; i < gateCount; i++) {
      const s = this.sampleAt((i + 1) * step);
      basis.makeBasis(s.right, s.up, s.tangent.clone().negate());
      dummy.position.copy(s.position).addScaledVector(s.up, -0.2);
      dummy.quaternion.setFromRotationMatrix(basis);
      dummy.scale.set(1, 0.68, 1);
      dummy.updateMatrix();
      gateMesh.setMatrixAt(i, dummy.matrix);
      stripMesh.setMatrixAt(i, dummy.matrix);
    }
    gateMesh.instanceMatrix.needsUpdate = true;
    stripMesh.instanceMatrix.needsUpdate = true;
    gateMesh.computeBoundingSphere();
    stripMesh.computeBoundingSphere();
    this.group.add(gateMesh, stripMesh);

    const pylonPairs = 125;
    const pylonGeo = new THREE.BoxGeometry(0.32, 1.05, 0.55);
    const pylonMat = new THREE.MeshStandardMaterial({
      color: PALETTE.deepForest,
      roughness: 0.55,
      metalness: 0.5,
    });
    const pylonMesh = new THREE.InstancedMesh(pylonGeo, pylonMat, pylonPairs * 2);

    let pIdx = 0;
    for (let i = 0; i < pylonPairs; i++) {
      const s = this.sampleAt((i / pylonPairs) * this.length);
      basis.makeBasis(s.right, s.up, s.tangent.clone().negate());
      for (const side of [-1, 1] as const) {
        dummy.position
          .copy(s.position)
          .addScaledVector(s.right, side * (this.halfWidth + 0.35))
          .addScaledVector(s.up, 0.45);
        dummy.quaternion.setFromRotationMatrix(basis);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        pylonMesh.setMatrixAt(pIdx++, dummy.matrix);
      }
    }
    pylonMesh.instanceMatrix.needsUpdate = true;
    pylonMesh.computeBoundingSphere();
    this.group.add(pylonMesh);

    this.disposables.push(gateGeo, gateMat, ringStripGeo, ringStripMat, pylonGeo, pylonMat);
  }

  private buildHazardsAndPickups(): void {
    // 1. Drifting Space Debris Hazards + Early Warning Markers (~70m upstream)
    const rockGeo = new THREE.DodecahedronGeometry(1.35, 1);
    const posAttr = rockGeo.attributes.position;
    for (let i = 0; i < posAttr.count; i++) {
      const vx = posAttr.getX(i);
      const vy = posAttr.getY(i);
      const vz = posAttr.getZ(i);
      const n = 0.8 + 0.28 * Math.sin(vx * 3.1 + vy * 2.7 + vz * 4.1);
      posAttr.setXYZ(i, vx * n, vy * n * 0.78, vz * n);
    }
    rockGeo.computeVertexNormals();

    const rockMat = new THREE.MeshStandardMaterial({
      color: 0x3b424c,
      roughness: 0.78,
      metalness: 0.35,
    });
    const hazardRingGeo = new THREE.TorusGeometry(1.55, 0.08, 6, 20);
    hazardRingGeo.rotateX(Math.PI / 2);
    const hazardWarnMat = new THREE.MeshStandardMaterial({
      color: PALETTE.warmAmber,
      emissive: PALETTE.warmAmber,
      emissiveIntensity: 1.05,
      roughness: 0.35,
    });

    // Early warning marker geometry (overhead amber chevron posts 70m ahead of each debris)
    const warnPostGeo = new THREE.OctahedronGeometry(0.65, 0);

    const hazardFracs = [0.09, 0.16, 0.24, 0.33, 0.44, 0.54, 0.65, 0.76, 0.85, 0.93];
    this.disposables.push(rockGeo, rockMat, hazardRingGeo, hazardWarnMat, warnPostGeo);

    hazardFracs.forEach((frac, idx) => {
      const s = frac * this.length;
      // Confine drift to half of the road on one side so there is ALWAYS a 12m+ safe gap!
      const side = idx % 2 === 0 ? -1 : 1;
      const baseD = side * (this.halfWidth * 0.42);
      const ampD = 2.6;

      const hGroup = new THREE.Group();
      const rock = new THREE.Mesh(rockGeo, rockMat);
      rock.castShadow = true;
      rock.position.y = 1.05;
      const ring = new THREE.Mesh(hazardRingGeo, hazardWarnMat);
      ring.position.y = 0.18;
      hGroup.add(rock, ring);
      this.group.add(hGroup);

      // Early warning markers on both shoulders 70m upstream
      const warnSample = this.sampleAt(s - 70);
      this._tmpNegTan.copy(warnSample.tangent).negate();
      this._tmpBasis.makeBasis(warnSample.right, warnSample.up, this._tmpNegTan);
      for (const wSide of [-1, 1] as const) {
        const marker = new THREE.Mesh(warnPostGeo, hazardWarnMat);
        marker.position
          .copy(warnSample.position)
          .addScaledVector(warnSample.right, wSide * (this.halfWidth - 0.6))
          .addScaledVector(warnSample.up, 2.2);
        marker.quaternion.setFromRotationMatrix(this._tmpBasis);
        this.group.add(marker);
      }

      this.hazards.push({
        id: idx,
        s,
        baseD,
        ampD,
        freq: 0.75 + (idx % 3) * 0.25,
        phase: idx * 1.1,
        d: baseD,
        radius: 1.55,
        mesh: hGroup,
      });
    });

    // 2. Power-Up Pickups (Shield, Turbo, EMP)
    const pickupGeo = new THREE.OctahedronGeometry(0.82, 0);
    const pickupMats: Record<PowerUpType, THREE.MeshStandardMaterial> = {
      shield: new THREE.MeshStandardMaterial({
        color: 0x6bcb77,
        emissive: 0x4f9d5a,
        emissiveIntensity: 1.05,
        roughness: 0.25,
      }),
      turbo: new THREE.MeshStandardMaterial({
        color: PALETTE.auroraTeal,
        emissive: PALETTE.auroraTeal,
        emissiveIntensity: 1.1,
        roughness: 0.25,
      }),
      emp: new THREE.MeshStandardMaterial({
        color: PALETTE.warmAmber,
        emissive: PALETTE.warmAmber,
        emissiveIntensity: 1.1,
        roughness: 0.25,
      }),
    };
    this.disposables.push(pickupGeo, pickupMats.shield, pickupMats.turbo, pickupMats.emp);

    const pickupSpecs: Array<{ frac: number; laneFrac: number; type: PowerUpType }> = [
      { frac: 0.08, laneFrac: 0.35, type: 'turbo' },
      { frac: 0.21, laneFrac: 0.0, type: 'emp' },
      { frac: 0.31, laneFrac: 0.4, type: 'shield' },
      { frac: 0.46, laneFrac: 0.35, type: 'emp' },
      { frac: 0.59, laneFrac: 0.0, type: 'turbo' },
      { frac: 0.70, laneFrac: -0.35, type: 'shield' },
      { frac: 0.81, laneFrac: 0.3, type: 'emp' },
      { frac: 0.90, laneFrac: -0.35, type: 'turbo' },
    ];

    pickupSpecs.forEach((spec, idx) => {
      const s = spec.frac * this.length;
      const d = spec.laneFrac * this.halfWidth;
      const sample = this.sampleAt(s);
      const mesh = new THREE.Mesh(pickupGeo, pickupMats[spec.type]);
      mesh.position
        .copy(sample.position)
        .addScaledVector(sample.right, d)
        .addScaledVector(sample.up, 1.15);
      this.group.add(mesh);

      this.pickups.push({
        id: idx,
        s,
        d,
        type: spec.type,
        respawnTimer: 0,
        mesh,
      });
    });
  }

  public update(elapsed: number, dt = 0.016): void {
    if (this.boostChevronMat?.map) {
      this.boostChevronMat.map.offset.y = -(elapsed * 1.4) % 1;
    }
    if (this.rechargeMat?.map) {
      this.rechargeMat.map.offset.y = -(elapsed * 0.9) % 1;
    }
    const pulse = 0.95 + Math.sin(elapsed * 2.5) * 0.15;
    for (const mat of this.animatedMaterials) {
      mat.emissiveIntensity = pulse;
    }

    // Update drifting hazards
    for (const h of this.hazards) {
      h.d = h.baseD + Math.sin(elapsed * h.freq + h.phase) * h.ampD;
      const sample = this.sampleAt(h.s);
      this._tmpNegTan.copy(sample.tangent).negate();
      this._tmpBasis.makeBasis(sample.right, sample.up, this._tmpNegTan);
      h.mesh.position.copy(sample.position).addScaledVector(sample.right, h.d);
      h.mesh.quaternion.setFromRotationMatrix(this._tmpBasis);
      h.mesh.children[0].rotation.y = elapsed * 1.1 + h.phase;
      h.mesh.children[0].rotation.x = elapsed * 0.6;
    }

    // Update power-up pickups
    for (const p of this.pickups) {
      if (p.respawnTimer > 0) {
        p.respawnTimer = Math.max(0, p.respawnTimer - dt);
        p.mesh.visible = p.respawnTimer <= 0;
      }
      if (p.mesh.visible) {
        p.mesh.rotation.y = elapsed * 2.2 + p.id;
      }
    }
  }

  public dispose(): void {
    for (const d of this.disposables) {
      d.dispose();
    }
    this.disposables.length = 0;
  }
}
