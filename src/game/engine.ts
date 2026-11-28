import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';

import { AIController, CarSimState } from './ai';
import { SpaceAudioEngine } from './audio';
import { RaceCameraController } from './camera';
import { createHypercar, HypercarInstance } from './car';
import { CosmicEffects } from './effects';
import { InputManager } from './input';
import { CosmicTrack, getTrackMinimapPath, TrackSample } from './track';
import {
  AI_PROFILES,
  CAR_MODELS,
  CameraMode,
  CHAMPIONSHIP_POINTS,
  ChampionshipInfo,
  CarModelId,
  DIFFICULTY_SPEEDS_KMH,
  Difficulty,
  GamePhase,
  HudNotification,
  HudSnapshot,
  LoadingProgress,
  loadSavedBestLaps,
  MenuScreen,
  MinimapDot,
  PALETTE,
  PLAYER_COLORS,
  PowerUpType,
  RACE_CONFIG,
  RaceMode,
  saveBestLapIfFaster,
  StandingEntry,
  TRACK_DEFINITIONS,
  TrackId,
} from './types';

const CHAMPIONSHIP_ORDER: TrackId[] = ['meridian', 'solaris', 'eclipse'];

export class NovaDriftEngine {
  private readonly container: HTMLElement;
  private readonly onHudUpdate: (snapshot: HudSnapshot) => void;
  private readonly onLoadProgress?: (progress: LoadingProgress) => void;

  public readonly input = new InputManager();
  public readonly audio = new SpaceAudioEngine();

  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly cameraController: RaceCameraController;
  private track!: CosmicTrack;
  private effects!: CosmicEffects;
  private readonly aiController = new AIController();

  private readonly showroomGroup = new THREE.Group();
  private readonly showroomDisposables: Array<{ dispose: () => void }> = [];

  private readonly composer: EffectComposer;
  private readonly bloomPass: UnrealBloomPass;
  private readonly keyLight: THREE.DirectionalLight;
  private readonly envRT: THREE.WebGLRenderTarget;
  private readonly maxAniso: number;

  private readonly carStates: CarSimState[] = [];
  private readonly carMeshes: Map<string, HypercarInstance> = new Map();
  private readonly nearMissCooldowns: Map<string, number> = new Map();
  private readonly hazardCooldowns: Map<string, number> = new Map();
  private readonly rechargeCooldowns: Map<string, number> = new Map();

  private phase: GamePhase = 'menu';
  private menuScreen: MenuScreen = 'loading';
  private raceMode: RaceMode = 'single';
  private trackId: TrackId = 'meridian';
  private selectedSingleTrackId: TrackId = 'meridian';
  private carModelId: CarModelId = 'valkyrie';
  private difficulty: Difficulty = 'normal';
  private playerColorHex: string = PLAYER_COLORS[0].hex;
  private playerColorValue: number = PLAYER_COLORS[0].value;

  // Showroom interactive rotation & parallax
  private showroomYaw = 0.25;
  private showroomDragVel = 0;
  private targetParallaxX = 0;
  private targetParallaxY = 0;
  private parallaxX = 0;
  private parallaxY = 0;
  private reducedMotion = false;
  private sceneReady = false;

  // Championship tracking
  private champRaceIndex = 0;
  private readonly champPoints: Map<string, number> = new Map();
  private readonly champPointsBeforeRace: Map<string, number> = new Map();
  private readonly lastPointsAwarded: Map<string, number> = new Map();

  private savedBestLapMs: number | null = null;
  private newTrackRecord = false;

  private countdownTimer = 3.0;
  private lastCountdownInt = 4;
  private raceTimeMs = 0;
  private elapsedTotal = 0;
  private lastPlayerRank = 8;
  private overtakeGraceTimer = 0;
  private notification: HudNotification | null = null;
  private notificationTimer = 0;
  private notifSeq = 1;

  private frameId = 0;
  private lastTimeMs = 0;
  private hudAccum = 0;
  private disposed = false;

  // Scratch objects (zero GC in loop)
  private readonly _sample: TrackSample = {
    s: 0,
    position: new THREE.Vector3(),
    tangent: new THREE.Vector3(),
    right: new THREE.Vector3(),
    up: new THREE.Vector3(),
    curvature: 0,
    bankAngle: 0,
  };
  private readonly _basis = new THREE.Matrix4();
  private readonly _quat = new THREE.Quaternion();
  private readonly _localQuat = new THREE.Quaternion();
  private readonly _localEuler = new THREE.Euler(0, 0, 0, 'YXZ');
  private readonly _negTan = new THREE.Vector3();
  private readonly _worldPos = new THREE.Vector3();
  private readonly _pPos = new THREE.Vector3();
  private readonly _pVel = new THREE.Vector3();
  private readonly _minimapTmp = { x: 0.5, y: 0.5 };
  private readonly _sortedCars: CarSimState[] = [];

  constructor(
    container: HTMLElement,
    onHudUpdate: (snapshot: HudSnapshot) => void,
    onLoadProgress?: (progress: LoadingProgress) => void
  ) {
    this.container = container;
    this.onHudUpdate = onHudUpdate;
    this.onLoadProgress = onLoadProgress;

    this.reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    // Single rendering setup: ACESFilmicToneMapping, exposure 0.9, sRGB output
    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.9;
    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(PALETTE.midnightNavy);
    this.scene.fog = new THREE.FogExp2(PALETTE.midnightNavy, 0.00055);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
    this.scene.environment = this.envRT.texture;
    this.scene.environmentIntensity = 0.2;
    pmrem.dispose();

    // Fixed lighting: one directional light (~1.5) + one hemisphere light (~0.5)
    const hemi = new THREE.HemisphereLight(0x73b3aa, PALETTE.midnightNavy, 0.5);
    this.scene.add(hemi);

    const key = new THREE.DirectionalLight(0xffe6c8, 1.5);
    key.position.set(14, 18, -22);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.camera.near = 10;
    key.shadow.camera.far = 650;
    const d = 120;
    key.shadow.camera.left = -d;
    key.shadow.camera.right = d;
    key.shadow.camera.top = d;
    key.shadow.camera.bottom = -d;
    key.shadow.bias = -0.0005;
    key.shadow.normalBias = 0.02;
    this.scene.add(key);
    this.scene.add(key.target);
    this.keyLight = key;

    this.cameraController = new RaceCameraController(width / height);
    this.maxAniso = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());

    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.cameraController.camera));
    this.bloomPass = new UnrealBloomPass(new THREE.Vector2(width, height), 0.2, 0.2, 0.9);
    this.composer.addPass(this.bloomPass);
    this.composer.addPass(new OutputPass());

    window.addEventListener('resize', this.handleResize);
    this.lastTimeMs = performance.now();
    this.frameId = requestAnimationFrame(this.tick);
    void this.runInitSequence();
  }

  private nextFrame(): Promise<void> {
    return new Promise((resolve) => requestAnimationFrame(() => resolve()));
  }

  private async runInitSequence(): Promise<void> {
    const report = (percent: number, stepLabel: string, ready = false) => {
      if (!this.disposed) {
        this.onLoadProgress?.({ percent, stepLabel, ready });
      }
    };

    report(14, 'Initializing WebGL & cosmic lighting');
    await this.nextFrame();
    if (this.disposed) return;

    report(36, 'Generating nebula sky, ringed planet & asteroid field');
    this.effects = new CosmicEffects();
    this.scene.add(this.effects.envGroup);
    this.scene.add(this.effects.fxGroup);
    await this.nextFrame();
    if (this.disposed) return;

    report(60, 'Constructing orbital showroom & hypercar fleet');
    this.buildShowroomPlatform();
    this.scene.add(this.showroomGroup);
    this.refreshSavedBestLap();
    this.initCars();
    await this.nextFrame();
    if (this.disposed) return;

    report(84, 'Building Meridian, Solaris & Eclipse circuits');
    this.track = new CosmicTrack(this.trackId, this.maxAniso);
    this.track.group.visible = false;
    this.scene.add(this.track.group);
    getTrackMinimapPath('meridian');
    getTrackMinimapPath('solaris');
    getTrackMinimapPath('eclipse');
    await this.nextFrame();
    if (this.disposed) return;

    report(96, 'Pre-compiling showroom & track shaders');
    this.setupMenuShowcase();
    this.renderer.compile(this.scene, this.cameraController.camera);
    this.sceneReady = true;
    await this.nextFrame();
    if (this.disposed) return;

    report(100, 'Ready for launch', true);
    this.emitHudSnapshot();
  }

  private buildShowroomPlatform(): void {
    // Dark reflective circular disc (top surface at y = 0)
    const discGeo = new THREE.CylinderGeometry(4.5, 4.85, 0.28, 64);
    const discMat = new THREE.MeshStandardMaterial({
      color: 0x0b1018,
      metalness: 0.72,
      roughness: 0.22,
    });
    const disc = new THREE.Mesh(discGeo, discMat);
    disc.position.y = -0.14;
    disc.receiveShadow = true;
    this.showroomGroup.add(disc);

    // Dark chamfered outer rim collar
    const rimGeo = new THREE.TorusGeometry(4.52, 0.06, 10, 64);
    rimGeo.rotateX(Math.PI / 2);
    const rimMat = new THREE.MeshStandardMaterial({
      color: PALETTE.charcoal,
      metalness: 0.7,
      roughness: 0.3,
    });
    const rim = new THREE.Mesh(rimGeo, rimMat);
    rim.position.y = 0.0;
    this.showroomGroup.add(rim);

    // Thin subtle teal accent ring (well below bloom threshold 0.9 -> zero glare)
    const accentGeo = new THREE.RingGeometry(4.32, 4.38, 72);
    accentGeo.rotateX(-Math.PI / 2);
    const accentMat = new THREE.MeshBasicMaterial({
      color: PALETTE.auroraTeal,
      transparent: true,
      opacity: 0.45,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const accent = new THREE.Mesh(accentGeo, accentMat);
    accent.position.y = 0.005;
    this.showroomGroup.add(accent);

    // Hairline inner ring
    const innerGeo = new THREE.RingGeometry(2.95, 2.98, 64);
    innerGeo.rotateX(-Math.PI / 2);
    const innerMat = new THREE.MeshBasicMaterial({
      color: PALETTE.offWhite,
      transparent: true,
      opacity: 0.14,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const inner = new THREE.Mesh(innerGeo, innerMat);
    inner.position.y = 0.005;
    this.showroomGroup.add(inner);

    // Soft radial contact shadow directly beneath the car
    const shadowCanvas = document.createElement('canvas');
    shadowCanvas.width = 256;
    shadowCanvas.height = 256;
    const sCtx = shadowCanvas.getContext('2d')!;
    const grad = sCtx.createRadialGradient(128, 128, 14, 128, 128, 120);
    grad.addColorStop(0, 'rgba(3, 5, 10, 0.82)');
    grad.addColorStop(0.55, 'rgba(3, 5, 10, 0.42)');
    grad.addColorStop(1, 'rgba(3, 5, 10, 0)');
    sCtx.fillStyle = grad;
    sCtx.fillRect(0, 0, 256, 256);

    const shadowTex = new THREE.CanvasTexture(shadowCanvas);
    shadowTex.colorSpace = THREE.SRGBColorSpace;
    const shadowGeo = new THREE.PlaneGeometry(3.8, 6.2);
    shadowGeo.rotateX(-Math.PI / 2);
    const shadowMat = new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
    });
    const contactShadow = new THREE.Mesh(shadowGeo, shadowMat);
    contactShadow.position.y = 0.01;
    this.showroomGroup.add(contactShadow);

    this.showroomDisposables.push(
      discGeo,
      discMat,
      rimGeo,
      rimMat,
      accentGeo,
      accentMat,
      innerGeo,
      innerMat,
      shadowTex,
      shadowGeo,
      shadowMat
    );
  }

  private refreshSavedBestLap(): void {
    const saved = loadSavedBestLaps();
    this.savedBestLapMs = saved[this.trackId] ?? null;
  }

  private rebuildTrack(newTrackId: TrackId): void {
    if (this.trackId === newTrackId && this.track) return;
    this.trackId = newTrackId;
    if (this.track) {
      this.scene.remove(this.track.group);
      this.track.dispose();
    }
    this.track = new CosmicTrack(newTrackId, this.maxAniso);
    this.track.group.visible = this.phase !== 'menu';
    this.scene.add(this.track.group);
    this.refreshSavedBestLap();
  }

  private initCars(): void {
    const playerState: CarSimState = {
      id: 'player',
      name: 'YOU',
      number: '01',
      colorHex: this.playerColorHex,
      modelId: this.carModelId,
      isPlayer: true,
      s: 0,
      d: 0,
      speedMps: 0,
      lateralVel: 0,
      yawOffset: 0,
      rollOffset: 0,
      nitro: 50,
      shield: 100,
      shieldBrokenTimer: 0,
      shieldImmuneTimer: 0,
      heldPowerUp: null,
      turboPowerTimer: 0,
      empSlowTimer: 0,
      isBoosting: false,
      boostPadTimer: 0,
      isDrifting: false,
      isSlipstreaming: false,
      steerVisual: 0,
      lap: 1,
      sectorMask: 0,
      totalProgress: 0,
      currentLapStartTimeMs: 0,
      bestLapMs: null,
      finishTimeMs: null,
      finished: false,
    };
    this.carStates.push(playerState);
    this.champPoints.set('player', 0);
    const pMesh = createHypercar(this.playerColorValue, '01', this.carModelId);
    this.scene.add(pMesh.root);
    this.carMeshes.set('player', pMesh);

    for (const profile of AI_PROFILES) {
      const aiState: CarSimState = {
        id: profile.id,
        name: profile.name,
        number: profile.number,
        colorHex: profile.hex,
        modelId: profile.modelId,
        isPlayer: false,
        s: 0,
        d: 0,
        speedMps: 0,
        lateralVel: 0,
        yawOffset: 0,
        rollOffset: 0,
        nitro: 40,
        shield: 100,
        shieldBrokenTimer: 0,
        shieldImmuneTimer: 0,
        heldPowerUp: null,
        turboPowerTimer: 0,
        empSlowTimer: 0,
        isBoosting: false,
        boostPadTimer: 0,
        isDrifting: false,
        isSlipstreaming: false,
        steerVisual: 0,
        lap: 1,
        sectorMask: 0,
        totalProgress: 0,
        currentLapStartTimeMs: 0,
        bestLapMs: null,
        finishTimeMs: null,
        finished: false,
        aiProfile: profile,
        aiTargetLane: profile.preferredLane,
        aiLaneTimer: 0,
        aiNitroCooldown: 2 + Math.random() * 2,
        aiNitroTimer: 0,
        aiBlockCooldown: 2 + Math.random() * 2,
        aiBlockTimer: 0,
      };
      this.carStates.push(aiState);
      this.champPoints.set(profile.id, 0);
      const mesh = createHypercar(profile.color, profile.number, profile.modelId);
      this.scene.add(mesh.root);
      this.carMeshes.set(profile.id, mesh);
    }
  }

  private setupMenuShowcase(): void {
    this.phase = 'menu';
    this.raceTimeMs = 0;
    this.notification = null;

    if (this.track) {
      this.track.group.visible = false;
    }
    this.showroomGroup.visible = true;

    const player = this.carStates[0];
    if (player) {
      player.s = 0;
      player.d = 0;
      player.speedMps = 0;
      player.yawOffset = 0;
      player.rollOffset = 0;
      const pMesh = this.carMeshes.get('player');
      if (pMesh) {
        pMesh.root.position.set(0, 0.02, 0);
        pMesh.root.rotation.set(0, this.showroomYaw, 0);
      }
    }

    for (let i = 0; i < this.carStates.length; i++) {
      const c = this.carStates[i];
      const mesh = this.carMeshes.get(c.id);
      if (mesh) mesh.root.visible = c.isPlayer;
    }

    this.emitHudSnapshot();
  }

  public setMenuScreen(screen: MenuScreen): void {
    this.menuScreen = screen;
  }

  public addShowroomDrag(deltaPxX: number): void {
    const deltaAngle = deltaPxX * 0.008;
    this.showroomYaw += deltaAngle;
    this.showroomDragVel = THREE.MathUtils.clamp(deltaAngle * 35, -3.5, 3.5);
  }

  public setPointerParallax(nx: number, ny: number): void {
    this.targetParallaxX = THREE.MathUtils.clamp(nx, -1, 1);
    this.targetParallaxY = THREE.MathUtils.clamp(ny, -1, 1);
  }

  public setPlayerColor(hex: string, value: number): void {
    this.playerColorHex = hex;
    this.playerColorValue = value;
    if (this.carStates[0]) this.carStates[0].colorHex = hex;
    this.carMeshes.get('player')?.setPaintColor(value);
    this.emitHudSnapshot();
  }

  public setCarModel(modelId: CarModelId): void {
    if (this.carModelId === modelId) return;
    this.carModelId = modelId;
    if (this.carStates[0]) this.carStates[0].modelId = modelId;

    const oldMesh = this.carMeshes.get('player');
    if (oldMesh) {
      this.scene.remove(oldMesh.root);
      oldMesh.dispose();
    }
    const newMesh = createHypercar(this.playerColorValue, '01', modelId);
    this.scene.add(newMesh.root);
    this.carMeshes.set('player', newMesh);
    if (this.phase === 'menu') {
      newMesh.root.position.set(0, 0.02, 0);
      newMesh.root.rotation.set(0, this.showroomYaw, 0);
    }
    this.emitHudSnapshot();
  }

  public setTrackId(trackId: TrackId): void {
    this.selectedSingleTrackId = trackId;
    this.rebuildTrack(trackId);
    this.emitHudSnapshot();
  }

  public setRaceMode(mode: RaceMode): void {
    this.raceMode = mode;
    this.emitHudSnapshot();
  }

  public setDifficulty(diff: Difficulty): void {
    this.difficulty = diff;
    this.emitHudSnapshot();
  }

  public toggleMute(): boolean {
    this.audio.unlock();
    const muted = this.audio.toggleMute();
    this.emitHudSnapshot();
    return muted;
  }

  public toggleCamera(): CameraMode {
    const mode = this.cameraController.toggleMode();
    this.emitHudSnapshot();
    return mode;
  }

  public startNewSession(): void {
    this.audio.unlock();
    if (this.raceMode === 'championship') {
      this.champRaceIndex = 0;
      for (const c of this.carStates) {
        this.champPoints.set(c.id, 0);
        this.champPointsBeforeRace.set(c.id, 0);
      }
      this.rebuildTrack(CHAMPIONSHIP_ORDER[0]);
    } else {
      this.rebuildTrack(this.selectedSingleTrackId);
    }
    this.startRace();
  }

  public nextChampionshipRace(): void {
    if (this.raceMode !== 'championship') return;
    for (const c of this.carStates) {
      this.champPointsBeforeRace.set(c.id, this.champPoints.get(c.id) ?? 0);
    }
    this.champRaceIndex = Math.min(CHAMPIONSHIP_ORDER.length - 1, this.champRaceIndex + 1);
    this.rebuildTrack(CHAMPIONSHIP_ORDER[this.champRaceIndex]);
    this.startRace();
  }

  public startRace(): void {
    if (!this.sceneReady) return;
    this.audio.unlock();
    this.showroomGroup.visible = false;
    this.track.group.visible = true;
    if (this.raceMode === 'championship') {
      for (const c of this.carStates) {
        this.champPoints.set(c.id, this.champPointsBeforeRace.get(c.id) ?? 0);
      }
    }
    const L = this.track.length;

    const gridSlots: Array<{ sOffset: number; dOffset: number }> = [
      { sOffset: -12, dOffset: -3.6 },
      { sOffset: -12, dOffset: 3.6 },
      { sOffset: -22, dOffset: -3.6 },
      { sOffset: -22, dOffset: 3.6 },
      { sOffset: -32, dOffset: -3.6 },
      { sOffset: -32, dOffset: 3.6 },
      { sOffset: -42, dOffset: -3.6 },
      { sOffset: -42, dOffset: 3.6 },
    ];

    const aiCars = this.carStates.filter((c) => !c.isPlayer);
    const player = this.carStates[0];
    const ordered = [...aiCars, player];

    ordered.forEach((car, slotIdx) => {
      const slot = gridSlots[slotIdx];
      car.s = ((slot.sOffset % L) + L) % L;
      car.d = slot.dOffset;
      car.speedMps = 0;
      car.lateralVel = 0;
      car.yawOffset = 0;
      car.rollOffset = 0;
      car.nitro = car.isPlayer ? 35 : 30;
      car.shield = 100;
      car.shieldBrokenTimer = 0;
      car.shieldImmuneTimer = 0;
      car.heldPowerUp = null;
      car.turboPowerTimer = 0;
      car.empSlowTimer = 0;
      car.isBoosting = false;
      car.boostPadTimer = 0;
      car.isDrifting = false;
      car.isSlipstreaming = false;
      car.steerVisual = 0;
      car.lap = 1;
      car.sectorMask = 0;
      car.totalProgress = slot.sOffset;
      car.currentLapStartTimeMs = 0;
      car.bestLapMs = null;
      car.finishTimeMs = null;
      car.finished = false;
      car.aiNitroCooldown = 2 + Math.random() * 2;
      car.aiNitroTimer = 0;
      car.aiBlockCooldown = 2 + Math.random() * 2;
      car.aiBlockTimer = 0;

      const mesh = this.carMeshes.get(car.id)!;
      mesh.root.visible = true;
      mesh.bodyGroup.rotation.set(0, 0, 0);
      this.syncCarTransform(car);
    });

    // Reset track pickups immediately
    for (const p of this.track.pickups) {
      p.respawnTimer = 0;
      p.mesh.visible = true;
    }

    this.nearMissCooldowns.clear();
    this.hazardCooldowns.clear();
    this.rechargeCooldowns.clear();
    this.lastPointsAwarded.clear();
    this.newTrackRecord = false;
    this.phase = 'countdown';
    this.countdownTimer = 3.0;
    this.lastCountdownInt = 4;
    this.raceTimeMs = 0;
    this.lastPlayerRank = 8;
    this.overtakeGraceTimer = 2.0;
    this.notification = null;
    this.notificationTimer = 0;

    this.track.sampleAt(player.s, this._sample);
    this.computeCarWorldPos(player, this._sample, this._worldPos);
    this.cameraController.snapToCar(this._worldPos, this._sample.tangent, this._sample.up);

    this.emitHudSnapshot();
  }

  public pauseRace(): void {
    if (this.phase === 'racing') {
      this.phase = 'paused';
      this.audio.updateContinuous(false, 0, false, false);
      this.emitHudSnapshot();
    }
  }

  public resumeRace(): void {
    if (this.phase === 'paused') {
      this.phase = 'racing';
      this.lastTimeMs = performance.now();
      this.emitHudSnapshot();
    }
  }

  public returnToMenu(): void {
    this.audio.updateContinuous(false, 0, false, false);
    this.rebuildTrack(this.selectedSingleTrackId);
    this.setupMenuShowcase();
  }

  private pushNotification(
    text: string,
    subtext: string | undefined,
    tone: 'teal' | 'amber' | 'white' | 'red'
  ): void {
    this.notification = {
      id: this.notifSeq++,
      text,
      subtext,
      tone,
    };
    this.notificationTimer = 1.9;
  }

  private computeCarWorldPos(car: CarSimState, sample: TrackSample, out: THREE.Vector3): void {
    out
      .copy(sample.position)
      .addScaledVector(sample.right, car.d)
      .addScaledVector(sample.up, 0.02);
  }

  private syncCarTransform(car: CarSimState): void {
    const mesh = this.carMeshes.get(car.id);
    if (!mesh) return;

    this.track.sampleAt(car.s, this._sample);
    this.computeCarWorldPos(car, this._sample, this._worldPos);

    this._negTan.copy(this._sample.tangent).negate();
    this._basis.makeBasis(this._sample.right, this._sample.up, this._negTan);
    this._quat.setFromRotationMatrix(this._basis);

    this._localEuler.set(0, car.yawOffset, car.rollOffset, 'YXZ');
    this._localQuat.setFromEuler(this._localEuler);

    mesh.root.position.copy(this._worldPos);
    mesh.root.quaternion.copy(this._quat).multiply(this._localQuat);
  }

  private applyShieldDamage(car: CarSimState, amount: number): void {
    if (car.shieldImmuneTimer > 0 || car.shieldBrokenTimer > 0) return;
    car.shield = Math.max(0, car.shield - amount);
    if (car.shield <= 0) {
      car.shieldBrokenTimer = 2.0;
      if (car.isPlayer && this.phase === 'racing') {
        this.audio.playShieldBreak();
        this.pushNotification('SHIELD DEPLETED', 'POWER REDUCED FOR 2S', 'red');
      }
    }
  }

  private activatePowerUp(car: CarSimState): void {
    const type = car.heldPowerUp;
    if (!type) return;
    car.heldPowerUp = null;

    if (type === 'shield') {
      car.shield = Math.min(100, car.shield + 50);
      car.shieldBrokenTimer = 0;
      car.shieldImmuneTimer = 3.5;
      if (car.isPlayer) {
        this.audio.playRechargePad();
        this.pushNotification('SHIELD ACTIVE', '+50 SHIELD · 3.5S IMMUNE', 'teal');
      }
    } else if (type === 'turbo') {
      car.turboPowerTimer = 2.4;
      car.nitro = Math.min(100, car.nitro + 35);
      if (car.isPlayer) {
        this.audio.playBoostPad();
        this.cameraController.triggerShake(0.18, 0.28);
        this.pushNotification('TURBO SURGE', 'OVERDRIVE ENGAGED', 'teal');
      }
    } else if (type === 'emp') {
      const L = this.track.length;
      let target: CarSimState | null = null;
      let bestDs = Infinity;
      for (const other of this.carStates) {
        if (other.id === car.id) continue;
        let ds = other.s - car.s;
        if (ds < -L * 0.5) ds += L;
        if (ds > 2 && ds < 160 && ds < bestDs) {
          bestDs = ds;
          target = other;
        }
      }
      if (target) {
        target.empSlowTimer = 2.2;
        this.applyShieldDamage(target, 25);
        this.track.sampleAt(target.s, this._sample);
        this.computeCarWorldPos(target, this._sample, this._pPos);
        this._pPos.addScaledVector(this._sample.up, 0.8);
        for (let k = 0; k < 10; k++) {
          this._pVel.set(
            (Math.random() - 0.5) * 14,
            2 + Math.random() * 6,
            (Math.random() - 0.5) * 14
          );
          this.effects.spawnParticle(this._pPos, this._pVel, PALETTE.warmAmber, 0.35, 0.9);
        }
        if (car.isPlayer) {
          this.audio.playEmp();
          this.pushNotification('EMP HIT!', `${target.name} DISRUPTED`, 'amber');
        } else if (target.isPlayer) {
          this.audio.playEmp();
          this.cameraController.triggerShake(0.2, 0.25);
          this.pushNotification('EMP STRIKE!', 'SYSTEMS SLOWED', 'red');
        }
      } else if (car.isPlayer) {
        this.audio.playEmp();
        this.pushNotification('EMP DISCHARGED', 'NO TARGET IN RANGE', 'amber');
      }
    }
  }

  private stepSimulation(dt: number): void {
    const actions = this.input.consumeActions();
    if (actions.toggleCamera && (this.phase === 'racing' || this.phase === 'countdown')) {
      this.toggleCamera();
    }
    if (actions.togglePause) {
      if (this.phase === 'racing') this.pauseRace();
      else if (this.phase === 'paused') this.resumeRace();
    }

    if (this.phase === 'paused') {
      return;
    }

    this.elapsedTotal += dt;
    if (this.track && this.track.group.visible) {
      this.track.update(this.elapsedTotal, dt);
    }

    if (this.notificationTimer > 0) {
      this.notificationTimer -= dt;
      if (this.notificationTimer <= 0) {
        this.notification = null;
      }
    }

    // Menu Showcase (on isolated circular platform, track hidden)
    if (this.phase === 'menu') {
      const pMesh = this.carMeshes.get('player');
      if (pMesh) {
        const autoSpin = this.reducedMotion ? 0 : 0.18;
        this.showroomYaw += (autoSpin + this.showroomDragVel) * dt;
        this.showroomDragVel = THREE.MathUtils.damp(this.showroomDragVel, 0, 5.5, dt);
        pMesh.root.position.set(0, 0.02, 0);
        pMesh.root.rotation.set(0, this.showroomYaw, 0);
        pMesh.updateVisuals(dt, 0, 0, false);
      }

      this.parallaxX = THREE.MathUtils.damp(this.parallaxX, this.targetParallaxX, 4.5, dt);
      this.parallaxY = THREE.MathUtils.damp(this.parallaxY, this.targetParallaxY, 4.5, dt);

      // Soft rim/key light positioned behind-right of showroom car
      this.keyLight.position.set(14, 16, -24);
      this.keyLight.target.position.set(0, 0.5, 0);
      this.keyLight.target.updateMatrixWorld();

      this._worldPos.set(0, 0.02, 0);
      this.cameraController.updateShowroom(
        dt,
        this.elapsedTotal,
        this._worldPos,
        this.menuScreen,
        this.parallaxX,
        this.parallaxY,
        this.reducedMotion
      );
      this.effects?.update(dt, this.elapsedTotal, this.cameraController.camera, 0, false);
      this.audio.updateContinuous(false, 0, false, false);
      return;
    }

    // Countdown Phase
    if (this.phase === 'countdown') {
      this.countdownTimer -= dt;
      const countInt = Math.ceil(this.countdownTimer);
      if (countInt < this.lastCountdownInt && countInt >= 1) {
        this.lastCountdownInt = countInt;
        this.audio.playCountdownTone(false);
      }

      const player = this.carStates[0];
      this.track.sampleAt(player.s, this._sample);
      this.computeCarWorldPos(player, this._sample, this._worldPos);
      this.cameraController.updateRace(
        dt,
        this._worldPos,
        this._sample.tangent,
        this._sample.right,
        this._sample.up,
        0,
        false,
        0
      );
      this.effects.update(dt, this.elapsedTotal, this.cameraController.camera, 0, false);
      this.audio.updateContinuous(true, 35, false, false);

      if (this.countdownTimer <= 0) {
        this.phase = 'racing';
        this.audio.playCountdownTone(true);
        this.pushNotification('GO!', 'FULL THROTTLE', 'teal');
      }
      return;
    }

    // Racing / Finished Phase
    if (this.phase === 'racing') {
      this.raceTimeMs += dt * 1000;
      if (this.overtakeGraceTimer > 0) this.overtakeGraceTimer -= dt;
    }

    const player = this.carStates[0];
    const inputState = this.input.getState();

    if (actions.resetCar && this.phase === 'racing') {
      player.d = 0;
      player.lateralVel = 0;
      player.yawOffset = 0;
      if (player.speedMps < 0) player.speedMps = 0;
      this.pushNotification('RECENTERED', undefined, 'white');
    }

    if (actions.usePowerUp && this.phase === 'racing' && !player.finished) {
      this.activatePowerUp(player);
    }

    // Cooldown map ticks
    for (const map of [this.nearMissCooldowns, this.hazardCooldowns, this.rechargeCooldowns]) {
      for (const [key, val] of map.entries()) {
        if (val - dt <= 0) map.delete(key);
        else map.set(key, val - dt);
      }
    }

    for (const car of this.carStates) {
      this.stepCar(car, inputState, dt);
    }

    this.resolveCarInteractions(dt);

    for (const car of this.carStates) {
      this.syncCarTransform(car);
      const mesh = this.carMeshes.get(car.id)!;
      mesh.updateVisuals(dt, car.speedMps, car.steerVisual, car.isBoosting);
      this.spawnCarParticles(car);
    }

    this.updateStandings();

    this.track.sampleAt(player.s, this._sample);
    this.computeCarWorldPos(player, this._sample, this._worldPos);

    this.keyLight.position.set(
      this._worldPos.x - 110,
      this._worldPos.y + 150,
      this._worldPos.z - 120
    );
    this.keyLight.target.position.copy(this._worldPos);
    this.keyLight.target.updateMatrixWorld();

    const playerSpeedKmh = player.speedMps * 3.6;
    this.cameraController.updateRace(
      dt,
      this._worldPos,
      this._sample.tangent,
      this._sample.right,
      this._sample.up,
      Math.max(0, playerSpeedKmh),
      player.isBoosting,
      player.yawOffset
    );

    this.effects.update(
      dt,
      this.elapsedTotal,
      this.cameraController.camera,
      Math.max(0, playerSpeedKmh),
      player.isBoosting
    );

    this.audio.updateContinuous(
      this.phase === 'racing',
      playerSpeedKmh,
      player.isBoosting,
      player.isDrifting
    );
  }

  private stepCar(
    car: CarSimState,
    inputState: ReturnType<InputManager['getState']>,
    dt: number
  ): void {
    const L = this.track.length;
    const oldS = car.s;
    this.track.sampleAt(car.s, this._sample);

    // Garage car model multipliers (capped within +-3%)
    const spec = CAR_MODELS.find((m) => m.id === car.modelId) ?? CAR_MODELS[0];
    const speedMult = car.isPlayer ? spec.speedMult : 1.0;
    const handlingMult = car.isPlayer ? spec.handlingMult : 1.0;
    const nitroMult = car.isPlayer ? spec.nitroMult : 1.0;

    // Status timers
    if (car.shieldBrokenTimer > 0) {
      car.shieldBrokenTimer = Math.max(0, car.shieldBrokenTimer - dt);
      if (car.shieldBrokenTimer === 0) {
        car.shield = 50; // Partial recharge after 2s slowdown
        if (car.isPlayer && this.phase === 'racing') {
          this.pushNotification('SHIELD RESTORED', '50% CAPACITY', 'teal');
        }
      }
    }
    if (car.shieldImmuneTimer > 0) {
      car.shieldImmuneTimer = Math.max(0, car.shieldImmuneTimer - dt);
    }
    if (car.turboPowerTimer > 0) {
      car.turboPowerTimer = Math.max(0, car.turboPowerTimer - dt);
    }
    if (car.empSlowTimer > 0) {
      car.empSlowTimer = Math.max(0, car.empSlowTimer - dt);
    }

    let steerInput = 0;
    let throttleInput = 0;
    let brakeInput = 0;
    let driftInput = false;
    let nitroInput = false;

    if (car.isPlayer && !car.finished && this.phase === 'racing') {
      steerInput = inputState.steer;
      throttleInput = inputState.accelerate ? 1 : 0;
      brakeInput = inputState.brake ? 1 : 0;
      driftInput = inputState.drift;
      nitroInput = inputState.nitro;
    } else {
      const aiCmd = car.isPlayer
        ? {
            steer: -car.d * 0.15,
            throttle: 0.55,
            brake: 0,
            useNitro: false,
            drift: false,
            usePowerUp: false,
          }
        : this.aiController.updateAICar(
            car,
            this.carStates,
            this.carStates[0],
            this.track,
            this.difficulty,
            dt
          );
      steerInput = aiCmd.steer;
      throttleInput = aiCmd.throttle;
      brakeInput = aiCmd.brake;
      driftInput = aiCmd.drift;
      nitroInput = aiCmd.useNitro;
      if (aiCmd.usePowerUp && !car.finished && this.phase === 'racing') {
        this.activatePowerUp(car);
      }
    }

    // Slipstream detection
    car.isSlipstreaming = false;
    if (!car.finished && car.speedMps > 36) {
      for (const other of this.carStates) {
        if (other.id === car.id) continue;
        let ds = other.s - car.s;
        if (ds < -L * 0.5) ds += L;
        if (ds > L * 0.5) ds -= L;
        if (ds > 4.5 && ds < 30 && Math.abs(other.d - car.d) < 2.3) {
          car.isSlipstreaming = true;
          break;
        }
      }
    }

    if (car.boostPadTimer > 0) {
      car.boostPadTimer = Math.max(0, car.boostPadTimer - dt);
    }

    // Boost pads
    for (const pad of this.track.boostPads) {
      let ds = Math.abs(car.s - pad.s);
      if (ds > L * 0.5) ds = L - ds;
      if (ds < pad.halfLength && Math.abs(car.d - pad.d) < pad.halfWidth + 0.7) {
        if (car.boostPadTimer < 0.8) {
          car.boostPadTimer = 1.4;
          car.nitro = Math.min(100, car.nitro + 18 * nitroMult);
          if (car.isPlayer && this.phase === 'racing') {
            this.audio.playBoostPad();
            this.cameraController.triggerShake(0.16, 0.22);
          }
        }
      }
    }

    // Shield recharge pads
    for (const pad of this.track.rechargePads) {
      let ds = Math.abs(car.s - pad.s);
      if (ds > L * 0.5) ds = L - ds;
      if (ds < pad.halfLength && Math.abs(car.d - pad.d) < pad.halfWidth + 0.7) {
        const key = `${car.id}-${pad.s}`;
        if (!this.rechargeCooldowns.has(key) && car.shield < 100 && car.shieldBrokenTimer <= 0) {
          this.rechargeCooldowns.set(key, 1.5);
          car.shield = Math.min(100, car.shield + 40);
          if (car.isPlayer && this.phase === 'racing') {
            this.audio.playRechargePad();
            this.pushNotification('SHIELD +40%', undefined, 'teal');
          }
        }
      }
    }

    // Power-up pickups
    for (const p of this.track.pickups) {
      if (p.respawnTimer > 0) continue;
      let ds = Math.abs(car.s - p.s);
      if (ds > L * 0.5) ds = L - ds;
      if (ds < 2.4 && Math.abs(car.d - p.d) < 2.0) {
        p.respawnTimer = 10.0;
        p.mesh.visible = false;
        car.heldPowerUp = p.type;
        if (car.isPlayer && this.phase === 'racing') {
          this.audio.playPickup();
          const label = p.type === 'shield' ? 'SHIELD' : p.type === 'turbo' ? 'TURBO' : 'EMP PULSE';
          this.pushNotification(`${label} ACQUIRED`, 'PRESS E TO USE', 'teal');
        }
      }
    }

    // Space debris hazard collisions
    for (const h of this.track.hazards) {
      let ds = Math.abs(car.s - h.s);
      if (ds > L * 0.5) ds = L - ds;
      if (ds < 2.3 && Math.abs(car.d - h.d) < h.radius + 0.9) {
        const hKey = `${car.id}-h${h.id}`;
        if (!this.hazardCooldowns.has(hKey)) {
          this.hazardCooldowns.set(hKey, 1.2);
          if (car.shieldImmuneTimer <= 0) {
            car.speedMps *= 0.68;
            const pushDir = car.d >= h.d ? 1 : -1;
            car.lateralVel += pushDir * 13;
          }
          this.applyShieldDamage(car, 32);
          this.track.sampleAt(car.s, this._sample);
          this.computeCarWorldPos(car, this._sample, this._pPos);
          this._pPos.addScaledVector(this._sample.up, 0.5);
          for (let k = 0; k < 7; k++) {
            this._pVel
              .copy(this._sample.tangent)
              .multiplyScalar(car.speedMps * 0.35)
              .addScaledVector(this._sample.right, (Math.random() - 0.5) * 10)
              .addScaledVector(this._sample.up, 3 + Math.random() * 5);
            this.effects.spawnParticle(this._pPos, this._pVel, PALETTE.warmAmber, 0.35, 0.85);
          }
          if (car.isPlayer && this.phase === 'racing') {
            this.audio.playImpact(0.9);
            this.cameraController.triggerShake(0.24, 0.25);
          }
        }
      }
    }

    // Nitro consumption
    const manualNitro = nitroInput && car.nitro > 1.5 && car.shieldBrokenTimer <= 0;
    if (manualNitro) {
      car.nitro = Math.max(0, car.nitro - (28 / nitroMult) * dt);
    } else {
      car.nitro = Math.min(100, car.nitro + 2.5 * nitroMult * dt);
    }
    car.isBoosting = manualNitro || car.boostPadTimer > 0 || car.turboPowerTimer > 0;

    // Top speed calculation
    let baseTopMps = (RACE_CONFIG.playerTopSpeedKmh * speedMult) / 3.6;
    let boostTopMps = (RACE_CONFIG.playerNitroSpeedKmh * speedMult) / 3.6;
    if (!car.isPlayer && car.aiProfile) {
      const bounds = DIFFICULTY_SPEEDS_KMH[this.difficulty];
      const aiBaseKmh = THREE.MathUtils.lerp(bounds.min, bounds.max, car.aiProfile.skillFactor);
      baseTopMps = (aiBaseKmh + 5) / 3.6;
      boostTopMps = Math.min(RACE_CONFIG.playerNitroSpeedKmh / 3.6, baseTopMps * 1.18);
    }
    if (car.isSlipstreaming) baseTopMps *= 1.08;
    let maxSpeedMps = car.isBoosting ? boostTopMps : baseTopMps;

    if (car.shieldBrokenTimer > 0) {
      maxSpeedMps *= 0.55;
    }
    if (car.empSlowTimer > 0) {
      maxSpeedMps *= 0.65;
    }

    const accelForce =
      ((car.isBoosting ? 58 : 34) + (car.isSlipstreaming ? 12 : 0)) *
      (car.shieldBrokenTimer > 0 ? 0.6 : 1.0);

    if (throttleInput > 0) {
      if (car.speedMps < 0) {
        car.speedMps += 52 * dt;
      } else {
        const speedFactor = 1 - Math.pow(THREE.MathUtils.clamp(car.speedMps / maxSpeedMps, 0, 1), 1.8);
        car.speedMps += throttleInput * accelForce * (0.38 + 0.62 * speedFactor) * dt;
      }
    } else if (brakeInput === 0) {
      car.speedMps -= (5.5 + car.speedMps * 0.08) * dt;
      if (car.speedMps < 0) car.speedMps = Math.min(0, car.speedMps + 12 * dt);
    }

    if (brakeInput > 0) {
      if (car.speedMps > 0.5) {
        car.speedMps = Math.max(0, car.speedMps - brakeInput * 54 * dt);
      } else if (car.isPlayer) {
        // Gentle reverse when holding brake at stop (triggers Wrong Way)
        car.speedMps = Math.max(-18, car.speedMps - brakeInput * 22 * dt);
      }
    }

    if (car.speedMps > maxSpeedMps) {
      car.speedMps = THREE.MathUtils.damp(car.speedMps, maxSpeedMps, 5.2, dt);
    }
    car.speedMps = THREE.MathUtils.clamp(
      car.speedMps,
      -18,
      (RACE_CONFIG.playerNitroSpeedKmh * 1.05) / 3.6
    );

    // Drifting state
    car.isDrifting = driftInput && Math.abs(steerInput) > 0.12 && car.speedMps > 24;
    if (car.isDrifting) {
      car.nitro = Math.min(100, car.nitro + 19 * nitroMult * dt);
      car.speedMps = Math.max(20, car.speedMps - 2.4 * dt);
    }

    // Speed-sensitive lateral steering (+steer = +d = Right)
    const speedRatio = THREE.MathUtils.clamp(Math.abs(car.speedMps) / 75, 0.2, 1.15);
    const steerGain = (car.isDrifting ? 35 : 25) * handlingMult * (0.55 + 0.45 * speedRatio);
    const targetLatVel = steerInput * steerGain;

    const centrifugalPush = -this._sample.curvature * car.speedMps * car.speedMps * 0.4;
    const bankGravityAid = -9.81 * Math.sin(this._sample.bankAngle) * 1.1;

    const latDamp = (car.isDrifting ? 6.5 : 10.5) * handlingMult;
    car.lateralVel = THREE.MathUtils.damp(car.lateralVel, targetLatVel, latDamp, dt);
    car.lateralVel += (centrifugalPush + bankGravityAid) * dt;

    car.s = ((car.s + car.speedMps * dt) % L + L) % L;
    car.d += car.lateralVel * dt;

    // Energy barriers: noticeable speed loss + shield drain
    const maxD = this.track.halfWidth - 1.3;
    if (Math.abs(car.d) > maxD) {
      const side = Math.sign(car.d);
      car.d = side * maxD;
      if (Math.sign(car.lateralVel) === side) {
        const hitStrength = Math.min(1, Math.abs(car.lateralVel) / 14);
        car.lateralVel = -car.lateralVel * 0.32;
        const scrub = THREE.MathUtils.lerp(0.91, 0.78, hitStrength);
        car.speedMps *= scrub;
        this.applyShieldDamage(car, 8 + hitStrength * 14);
        this.spawnBarrierSparks(car, side);
        if (car.isPlayer && hitStrength > 0.2 && this.phase === 'racing') {
          this.audio.playImpact(hitStrength * 0.75);
          this.cameraController.triggerShake(0.15 * hitStrength, 0.16);
        }
      }
    }

    car.steerVisual = THREE.MathUtils.damp(car.steerVisual, steerInput, 12, dt);
    const driftSlipAngle = car.isDrifting ? -steerInput * 0.24 : -steerInput * 0.07;
    const latAngle = -THREE.MathUtils.clamp(car.lateralVel * 0.01, -0.18, 0.18);
    car.yawOffset = THREE.MathUtils.damp(car.yawOffset, driftSlipAngle + latAngle, 11, dt);
    car.rollOffset = THREE.MathUtils.damp(car.rollOffset, -steerInput * 0.035, 9, dt);

    // Progress & Lap Counting
    let deltaS = car.s - oldS;
    if (deltaS < -L * 0.5) deltaS += L;
    if (deltaS > L * 0.5) deltaS -= L;
    car.totalProgress += deltaS;

    const sector = Math.min(3, Math.floor((car.s / L) * 4));
    if (sector === 0) {
      car.sectorMask |= 1;
    } else if (sector === 1 && (car.sectorMask & 1)) {
      car.sectorMask |= 2;
    } else if (sector === 2 && (car.sectorMask & 2)) {
      car.sectorMask |= 4;
    } else if (sector === 3 && (car.sectorMask & 4)) {
      car.sectorMask |= 8;
    }

    if (deltaS > 0 && oldS > L * 0.75 && car.s < L * 0.25 && (car.sectorMask & 0b1111) === 0b1111) {
      const lapDuration = this.raceTimeMs - car.currentLapStartTimeMs;
      if (lapDuration > 10000) {
        if (car.bestLapMs === null || lapDuration < car.bestLapMs) {
          car.bestLapMs = lapDuration;
        }
        if (car.isPlayer) {
          const saved = saveBestLapIfFaster(this.trackId, lapDuration);
          this.savedBestLapMs = saved.bestMs;
          if (saved.isNew) this.newTrackRecord = true;
        }
      }
      car.currentLapStartTimeMs = this.raceTimeMs;
      car.sectorMask = 1;

      if (car.lap >= RACE_CONFIG.totalLaps) {
        if (!car.finished) {
          car.finished = true;
          car.finishTimeMs = this.raceTimeMs;
          if (car.isPlayer && this.phase === 'racing') {
            this.audio.playLapChime(true);
            this.finishPlayerRace();
          }
        }
      } else {
        car.lap += 1;
        if (car.isPlayer && this.phase === 'racing') {
          this.audio.playLapChime(false);
          const isFinal = car.lap === RACE_CONFIG.totalLaps;
          this.pushNotification(
            isFinal ? 'FINAL LAP' : `LAP ${car.lap} / ${RACE_CONFIG.totalLaps}`,
            car.bestLapMs ? `BEST ${(car.bestLapMs / 1000).toFixed(2)}s` : undefined,
            isFinal ? 'amber' : 'teal'
          );
        }
      }
    }
  }

  private finishPlayerRace(): void {
    this.updateStandings();
    if (this.raceMode === 'championship') {
      this._sortedCars.forEach((c, idx) => {
        const pts = CHAMPIONSHIP_POINTS[idx] ?? 0;
        this.lastPointsAwarded.set(c.id, pts);
        this.champPoints.set(c.id, (this.champPoints.get(c.id) ?? 0) + pts);
      });
    }
    this.phase = 'finished';
    this.emitHudSnapshot();
  }

  private resolveCarInteractions(dt: number): void {
    void dt;
    const L = this.track.length;
    const minDs = 4.4;
    const minDd = 2.05;

    for (let i = 0; i < this.carStates.length; i++) {
      for (let j = i + 1; j < this.carStates.length; j++) {
        const a = this.carStates[i];
        const b = this.carStates[j];

        let ds = b.s - a.s;
        if (ds > L * 0.5) ds -= L;
        if (ds < -L * 0.5) ds += L;

        const dd = b.d - a.d;
        const absDs = Math.abs(ds);
        const absDd = Math.abs(dd);

        if ((a.isPlayer || b.isPlayer) && this.phase === 'racing') {
          const player = a.isPlayer ? a : b;
          const other = a.isPlayer ? b : a;
          if (
            absDs < 4.5 &&
            absDd >= minDd &&
            absDd < 3.45 &&
            player.speedMps > 52 &&
            !this.nearMissCooldowns.has(other.id)
          ) {
            this.nearMissCooldowns.set(other.id, 3.0);
            player.nitro = Math.min(100, player.nitro + 12);
            this.pushNotification('NEAR MISS', '+12 NITRO', 'teal');
          }
        }

        if (absDs < minDs && absDd < minDd) {
          const overlapD = minDd - absDd;
          const overlapS = minDs - absDs;

          if (overlapD < overlapS) {
            const pushDir = dd >= 0 ? 1 : -1;
            const sep = overlapD * 0.52;
            a.d -= pushDir * sep;
            b.d += pushDir * sep;

            const avgLat = (a.lateralVel + b.lateralVel) * 0.5;
            a.lateralVel = avgLat - pushDir * 3.2;
            b.lateralVel = avgLat + pushDir * 3.2;
          } else {
            const sDir = ds >= 0 ? 1 : -1;
            const sepS = overlapS * 0.35;
            a.s = ((a.s - sDir * sepS) % L + L) % L;
            b.s = ((b.s + sDir * sepS) % L + L) % L;

            if (sDir > 0 && a.speedMps > b.speedMps) {
              const transfer = (a.speedMps - b.speedMps) * 0.25;
              a.speedMps -= transfer;
              b.speedMps += transfer * 0.8;
            } else if (sDir < 0 && b.speedMps > a.speedMps) {
              const transfer = (b.speedMps - a.speedMps) * 0.25;
              b.speedMps -= transfer;
              a.speedMps += transfer * 0.8;
            }
          }

          this.applyShieldDamage(a, 6);
          this.applyShieldDamage(b, 6);

          if ((a.isPlayer || b.isPlayer) && this.phase === 'racing') {
            this.audio.playImpact(0.45);
            this.cameraController.triggerShake(0.11, 0.14);
          }
        }
      }
    }
  }

  private spawnBarrierSparks(car: CarSimState, side: number): void {
    this.track.sampleAt(car.s, this._sample);
    this.computeCarWorldPos(car, this._sample, this._worldPos);
    this._pPos
      .copy(this._worldPos)
      .addScaledVector(this._sample.right, side * 1.05)
      .addScaledVector(this._sample.up, 0.35);

    for (let k = 0; k < 3; k++) {
      this._pVel
        .copy(this._sample.tangent)
        .multiplyScalar(car.speedMps * 0.45)
        .addScaledVector(this._sample.right, -side * (3 + Math.random() * 5))
        .addScaledVector(this._sample.up, 2 + Math.random() * 5);
      this.effects.spawnParticle(this._pPos, this._pVel, PALETTE.warmAmber, 0.32, 0.65);
    }
  }

  private spawnCarParticles(car: CarSimState): void {
    if (car.speedMps < 15) return;
    this.track.sampleAt(car.s, this._sample);
    this.computeCarWorldPos(car, this._sample, this._worldPos);

    if (car.isBoosting || (car.isPlayer && Math.random() < 0.7) || Math.random() < 0.3) {
      const sideOff = (Math.random() < 0.5 ? -1 : 1) * 0.36;
      this._pPos
        .copy(this._worldPos)
        .addScaledVector(this._sample.tangent, -2.35)
        .addScaledVector(this._sample.right, sideOff)
        .addScaledVector(this._sample.up, 0.35);
      this._pVel
        .copy(this._sample.tangent)
        .multiplyScalar(-12 - Math.random() * 10)
        .addScaledVector(this._sample.up, (Math.random() - 0.5) * 1.2);
      const col = car.isBoosting ? PALETTE.auroraTeal : PALETTE.offWhite;
      this.effects.spawnParticle(
        this._pPos,
        this._pVel,
        col,
        car.isBoosting ? 0.25 : 0.14,
        car.isBoosting ? 0.9 : 0.45
      );
    }

    if (car.isDrifting) {
      for (const side of [-1, 1] as const) {
        if (Math.random() < 0.65) {
          this._pPos
            .copy(this._worldPos)
            .addScaledVector(this._sample.tangent, -1.38)
            .addScaledVector(this._sample.right, side * 0.94)
            .addScaledVector(this._sample.up, 0.12);
          this._pVel
            .copy(this._sample.tangent)
            .multiplyScalar(car.speedMps * 0.3)
            .addScaledVector(this._sample.right, (Math.random() - 0.5) * 4)
            .addScaledVector(this._sample.up, 1.5 + Math.random() * 3.5);
          this.effects.spawnParticle(this._pPos, this._pVel, PALETTE.warmAmber, 0.24, 0.6);
        }
      }
    }
  }

  private updateStandings(): void {
    this._sortedCars.length = 0;
    for (const c of this.carStates) this._sortedCars.push(c);

    this._sortedCars.sort((a, b) => {
      const scoreA = a.finished ? 1_000_000_000 - (a.finishTimeMs ?? 0) : a.totalProgress;
      const scoreB = b.finished ? 1_000_000_000 - (b.finishTimeMs ?? 0) : b.totalProgress;
      return scoreB - scoreA;
    });

    const playerIdx = this._sortedCars.findIndex((c) => c.isPlayer);
    const currentRank = playerIdx + 1;
    if (
      this.phase === 'racing' &&
      this.overtakeGraceTimer <= 0 &&
      currentRank < this.lastPlayerRank
    ) {
      this.pushNotification(
        currentRank === 1 ? 'RACE LEAD!' : `OVERTAKE! P${currentRank}`,
        currentRank <= 3 ? 'PODIUM PACE' : undefined,
        currentRank === 1 ? 'amber' : 'teal'
      );
    }
    this.lastPlayerRank = currentRank;
  }

  private emitHudSnapshot(): void {
    if (!this.sceneReady || !this.track || this.carStates.length === 0) return;
    const player = this.carStates[0];
    if (this._sortedCars.length === 0) {
      this.updateStandings();
    }

    const standings: StandingEntry[] = this._sortedCars.map((c, idx) => ({
      id: c.id,
      name: c.name,
      number: c.number,
      colorHex: c.colorHex,
      isPlayer: c.isPlayer,
      position: idx + 1,
      lap: c.lap,
      progress: c.totalProgress,
      finishTimeMs: c.finishTimeMs,
      bestLapMs: c.bestLapMs,
      finished: c.finished,
      pointsAwarded: this.lastPointsAwarded.get(c.id) ?? 0,
      totalPoints: this.champPoints.get(c.id) ?? 0,
    }));

    const playerIdx = standings.findIndex((s) => s.isPlayer);
    const playerPos = playerIdx >= 0 ? standings[playerIdx].position : 8;

    let gapAheadSec: number | null = null;
    if (playerIdx > 0) {
      const ahead = this._sortedCars[playerIdx - 1];
      const deltaM = Math.max(0, ahead.totalProgress - player.totalProgress);
      gapAheadSec = deltaM / Math.max(30, player.speedMps);
    }

    let gapBehindSec: number | null = null;
    if (playerIdx >= 0 && playerIdx < this._sortedCars.length - 1) {
      const behind = this._sortedCars[playerIdx + 1];
      const deltaM = Math.max(0, player.totalProgress - behind.totalProgress);
      gapBehindSec = deltaM / Math.max(30, behind.speedMps);
    }

    // Check closest space hazard within 110m ahead
    let hazardAheadDist: number | null = null;
    const L = this.track.length;
    for (const h of this.track.hazards) {
      const ds = (h.s - player.s + L) % L;
      if (ds > 2 && ds < 110) {
        if (hazardAheadDist === null || ds < hazardAheadDist) {
          hazardAheadDist = Math.round(ds);
        }
      }
    }

    const minimapDots: MinimapDot[] = this.carStates.map((c) => {
      this.track.sampleAt(c.s, this._sample);
      this.track.worldToMinimap(this._sample.position, this._minimapTmp);
      return {
        x: this._minimapTmp.x,
        y: this._minimapTmp.y,
        isPlayer: c.isPlayer,
        colorHex: c.colorHex,
      };
    });

    const champStandings = [...this.carStates]
      .sort((a, b) => (this.champPoints.get(b.id) ?? 0) - (this.champPoints.get(a.id) ?? 0))
      .map((c, idx) => ({
        id: c.id,
        name: c.name,
        number: c.number,
        colorHex: c.colorHex,
        isPlayer: c.isPlayer,
        points: this.champPoints.get(c.id) ?? 0,
        rank: idx + 1,
      }));

    const championship: ChampionshipInfo = {
      active: this.raceMode === 'championship',
      raceIndex: this.champRaceIndex,
      totalRaces: CHAMPIONSHIP_ORDER.length,
      isFinal: this.champRaceIndex >= CHAMPIONSHIP_ORDER.length - 1,
      standings: champStandings,
    };

    const trackDef = TRACK_DEFINITIONS.find((t) => t.id === this.trackId) ?? TRACK_DEFINITIONS[0];

    this.onHudUpdate({
      phase: this.phase,
      raceMode: this.raceMode,
      trackId: this.trackId,
      trackName: trackDef.name,
      carModelId: this.carModelId,
      countdownValue: Math.max(0, Math.ceil(this.countdownTimer)),
      position: playerPos,
      totalCars: this.carStates.length,
      lap: player.lap,
      totalLaps: RACE_CONFIG.totalLaps,
      speedKmh: Math.round(Math.abs(player.speedMps) * 3.6),
      nitro: Math.round(player.nitro),
      shield: Math.round(player.shield),
      shieldBroken: player.shieldBrokenTimer > 0,
      shieldImmune: player.shieldImmuneTimer > 0,
      heldPowerUp: player.heldPowerUp,
      isBoosting: player.isBoosting,
      isDrifting: player.isDrifting,
      isSlipstreaming: player.isSlipstreaming,
      empSlowed: player.empSlowTimer > 0,
      wrongWay: this.phase === 'racing' && player.speedMps < -1.2,
      hazardAheadDist,
      gapAheadSec,
      gapBehindSec,
      raceTimeMs: this.raceTimeMs,
      currentLapMs: Math.max(0, this.raceTimeMs - player.currentLapStartTimeMs),
      bestLapMs: player.bestLapMs,
      savedBestLapMs: this.savedBestLapMs,
      newTrackRecord: this.newTrackRecord,
      cameraMode: this.cameraController.mode,
      muted: this.audio.muted,
      standings,
      championship,
      minimapPath: this.track.minimapPath,
      minimapDots,
      notification: this.notification,
    });
  }

  private readonly tick = () => {
    if (this.disposed) return;

    const now = performance.now();
    const rawDt = (now - this.lastTimeMs) / 1000;
    this.lastTimeMs = now;
    const dt = Math.min(Math.max(rawDt, 0.001), 0.05);

    if (this.sceneReady) {
      this.stepSimulation(dt);
      this.hudAccum += dt;
      if (this.hudAccum >= 0.066) {
        this.hudAccum = 0;
        this.emitHudSnapshot();
      }
    } else if (this.effects) {
      this.elapsedTotal += dt;
      this.effects.update(dt, this.elapsedTotal, this.cameraController.camera, 0, false);
    }

    this.composer.render();
    this.frameId = requestAnimationFrame(this.tick);
  };

  private readonly handleResize = () => {
    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;
    if (width <= 0 || height <= 0) return;

    this.cameraController.resize(width / height);
    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.composer.setSize(width, height);
    this.bloomPass.resolution.set(width, height);
  };

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    window.removeEventListener('resize', this.handleResize);

    this.input.dispose();
    this.audio.dispose();
    this.track?.dispose();
    this.effects?.dispose();
    for (const d of this.showroomDisposables) {
      d.dispose();
    }
    this.showroomDisposables.length = 0;
    for (const mesh of this.carMeshes.values()) {
      mesh.dispose();
    }
    this.carMeshes.clear();
    this.envRT.dispose();
    this.composer.dispose();
    this.renderer.dispose();

    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
