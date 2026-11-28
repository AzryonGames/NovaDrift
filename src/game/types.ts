export type GamePhase = 'menu' | 'countdown' | 'racing' | 'paused' | 'finished';

export type Difficulty = 'easy' | 'normal' | 'hard';

export type CameraMode = 'chase' | 'hood';

export type AIPersonality = 'aggressive' | 'smooth' | 'defensive';

export type CarModelId = 'valkyrie' | 'apex' | 'nova';

export type TrackId = 'meridian' | 'solaris' | 'eclipse';

export type PowerUpType = 'shield' | 'turbo' | 'emp';

export type RaceMode = 'single' | 'championship';

export type MenuScreen = 'loading' | 'home' | 'garage' | 'setup' | 'howto';

export interface LoadingProgress {
  percent: number;
  stepLabel: string;
  ready: boolean;
}

export const PALETTE = {
  midnightNavy: 0x070b14,
  charcoal: 0x12171f,
  deepForest: 0x0f2a22,
  moss: 0x4f7a5a,
  auroraTeal: 0x3fd0b6,
  warmAmber: 0xe8a24a,
  offWhite: 0xe9eef2,
} as const;

export const PLAYER_COLORS = [
  { name: 'Aurora Teal', hex: '#3FD0B6', value: 0x3fd0b6 },
  { name: 'Solar Amber', hex: '#E8A24A', value: 0xe8a24a },
  { name: 'Glacier White', hex: '#E9EEF2', value: 0xe9eef2 },
  { name: 'Moss Emerald', hex: '#4F7A5A', value: 0x4f7a5a },
  { name: 'Cobalt Steel', hex: '#4A8FE8', value: 0x4a8fe8 },
  { name: 'Titanium Slate', hex: '#7A8B99', value: 0x7a8b99 },
] as const;

export interface CarModelSpec {
  id: CarModelId;
  name: string;
  tagline: string;
  speedMult: number;       // actual physics multiplier (0.97..1.03)
  handlingMult: number;    // actual physics multiplier (0.97..1.03)
  nitroMult: number;       // actual physics multiplier (0.97..1.03)
  speedRating: number;     // visual bar (amplified differences, visual only)
  handlingRating: number;
  nitroRating: number;
}

export const CAR_MODELS: CarModelSpec[] = [
  {
    id: 'valkyrie',
    name: 'Valkyrie-X',
    tagline: 'Balanced Orbital Interceptor',
    speedMult: 1.0,
    handlingMult: 1.0,
    nitroMult: 1.0,
    speedRating: 72,
    handlingRating: 74,
    nitroRating: 70,
  },
  {
    id: 'apex',
    name: 'Apex-R',
    tagline: 'High-Downforce Corner Carver',
    speedMult: 0.98,
    handlingMult: 1.03,
    nitroMult: 1.02,
    speedRating: 56,
    handlingRating: 96,
    nitroRating: 88,
  },
  {
    id: 'nova',
    name: 'Nova-GT',
    tagline: 'Longtail Velocity Prototype',
    speedMult: 1.03,
    handlingMult: 0.97,
    nitroMult: 0.99,
    speedRating: 96,
    handlingRating: 54,
    nitroRating: 64,
  },
];

export interface TrackDefinition {
  id: TrackId;
  name: string;
  subtitle: string;
}

export const TRACK_DEFINITIONS: TrackDefinition[] = [
  {
    id: 'meridian',
    name: 'Meridian Spiral',
    subtitle: '2 Hairpins · Fast S-Chicane',
  },
  {
    id: 'solaris',
    name: 'Solaris Apex',
    subtitle: '3 Switchbacks · Banked Ridge',
  },
  {
    id: 'eclipse',
    name: 'Eclipse Gauntlet',
    subtitle: 'Tight Double-Apex · Long Straight',
  },
];

export const CHAMPIONSHIP_POINTS = [25, 18, 15, 12, 10, 8, 6, 4] as const;

export interface AIRacerProfile {
  id: string;
  name: string;
  number: string;
  color: number;
  hex: string;
  modelId: CarModelId;
  personality: AIPersonality;
  preferredLane: number; // -0.6 to +0.6 of halfWidth
  skillFactor: number; // 0..1 within difficulty range
}

export const AI_PROFILES: AIRacerProfile[] = [
  {
    id: 'ai-1',
    name: 'K. VANCE',
    number: '07',
    color: 0xe8a24a,
    hex: '#E8A24A',
    modelId: 'nova',
    personality: 'aggressive',
    preferredLane: -0.35,
    skillFactor: 0.97,
  },
  {
    id: 'ai-2',
    name: 'S. ORLOV',
    number: '14',
    color: 0x5c9ead,
    hex: '#5C9EAD',
    modelId: 'apex',
    personality: 'smooth',
    preferredLane: 0.25,
    skillFactor: 0.87,
  },
  {
    id: 'ai-3',
    name: 'M. TANAKA',
    number: '23',
    color: 0x4f7a5a,
    hex: '#4F7A5A',
    modelId: 'valkyrie',
    personality: 'smooth',
    preferredLane: -0.15,
    skillFactor: 0.76,
  },
  {
    id: 'ai-4',
    name: 'L. MERCER',
    number: '41',
    color: 0xc97b4b,
    hex: '#C97B4B',
    modelId: 'valkyrie',
    personality: 'defensive',
    preferredLane: 0.4,
    skillFactor: 0.64,
  },
  {
    id: 'ai-5',
    name: 'N. KOWALSKI',
    number: '58',
    color: 0x7a9a8b,
    hex: '#7A9A8B',
    modelId: 'nova',
    personality: 'aggressive',
    preferredLane: -0.45,
    skillFactor: 0.52,
  },
  {
    id: 'ai-6',
    name: 'R. ALVAREZ',
    number: '77',
    color: 0x8ea4b8,
    hex: '#8EA4B8',
    modelId: 'apex',
    personality: 'defensive',
    preferredLane: 0.1,
    skillFactor: 0.36,
  },
  {
    id: 'ai-7',
    name: 'E. LIN',
    number: '92',
    color: 0xd4b46a,
    hex: '#D4B46A',
    modelId: 'valkyrie',
    personality: 'smooth',
    preferredLane: 0.35,
    skillFactor: 0.22,
  },
];

export const DIFFICULTY_SPEEDS_KMH: Record<Difficulty, { min: number; max: number }> = {
  easy: { min: 285, max: 300 },
  normal: { min: 300, max: 318 },
  hard: { min: 315, max: 332 },
};

export const RACE_CONFIG = {
  totalLaps: 3,
  trackLengthMeters: 3500,
  trackWidthMeters: 22,
  playerTopSpeedKmh: 320,
  playerNitroSpeedKmh: 400,
  totalCars: 8,
} as const;

export interface StandingEntry {
  id: string;
  name: string;
  number: string;
  colorHex: string;
  isPlayer: boolean;
  position: number;
  lap: number;
  progress: number;
  finishTimeMs: number | null;
  bestLapMs: number | null;
  finished: boolean;
  pointsAwarded: number;
  totalPoints: number;
}

export interface ChampionshipInfo {
  active: boolean;
  raceIndex: number; // 0..2
  totalRaces: number;
  isFinal: boolean;
  standings: Array<{
    id: string;
    name: string;
    number: string;
    colorHex: string;
    isPlayer: boolean;
    points: number;
    rank: number;
  }>;
}

export interface MinimapDot {
  x: number;
  y: number;
  isPlayer: boolean;
  colorHex: string;
}

export interface HudNotification {
  id: number;
  text: string;
  subtext?: string;
  tone: 'teal' | 'amber' | 'white' | 'red';
}

export interface HudSnapshot {
  phase: GamePhase;
  raceMode: RaceMode;
  trackId: TrackId;
  trackName: string;
  carModelId: CarModelId;
  countdownValue: number;
  position: number;
  totalCars: number;
  lap: number;
  totalLaps: number;
  speedKmh: number;
  nitro: number;
  shield: number; // 0..100
  shieldBroken: boolean;
  shieldImmune: boolean;
  heldPowerUp: PowerUpType | null;
  isBoosting: boolean;
  isDrifting: boolean;
  isSlipstreaming: boolean;
  empSlowed: boolean;
  wrongWay: boolean;
  hazardAheadDist: number | null; // meters if hazard within 110m
  gapAheadSec: number | null;
  gapBehindSec: number | null;
  raceTimeMs: number;
  currentLapMs: number;
  bestLapMs: number | null;
  savedBestLapMs: number | null;
  newTrackRecord: boolean;
  cameraMode: CameraMode;
  muted: boolean;
  standings: StandingEntry[];
  championship: ChampionshipInfo;
  minimapPath: { x: number; y: number }[];
  minimapDots: MinimapDot[];
  notification: HudNotification | null;
}

const BEST_LAP_STORAGE_KEY = 'nova_drift_best_laps_v1';

export function loadSavedBestLaps(): Partial<Record<TrackId, number>> {
  try {
    const raw = localStorage.getItem(BEST_LAP_STORAGE_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as Partial<Record<TrackId, number>>;
  } catch {
    return {};
  }
}

export function saveBestLapIfFaster(trackId: TrackId, lapMs: number): { bestMs: number; isNew: boolean } {
  const map = loadSavedBestLaps();
  const prev = map[trackId];
  if (prev === undefined || lapMs < prev) {
    map[trackId] = Math.round(lapMs);
    try {
      localStorage.setItem(BEST_LAP_STORAGE_KEY, JSON.stringify(map));
    } catch {
      // Ignore storage quota errors
    }
    return { bestMs: Math.round(lapMs), isNew: true };
  }
  return { bestMs: prev, isNew: false };
}
