export type GameMode = 'journey' | 'endless';

export type GamePhase =
  | 'title'
  | 'playing'
  | 'paused'
  | 'stage_clear'
  | 'victory'
  | 'game_over';

export type LanternKind = 'wish' | 'elder' | 'lotus';

export interface Vec2 {
  x: number;
  y: number;
}

export interface Lantern {
  id: number;
  kind: LanternKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  /** 0..100 flame energy. At 0, the lantern fades into the river. */
  warmth: number;
  maxWarmth: number;
  /** Visual bobbing / sway phase */
  bobPhase: number;
  flickerPhase: number;
  /** Tilt angle driven by velocity */
  tilt: number;
  /** Current cluster ID assigned each frame by Resonance solver */
  clusterId: number;
  /** Size of the cluster this lantern currently belongs to */
  clusterSize: number;
  /** Number of seconds this lantern has stayed alive */
  age: number;
  /** Smoothly interpolated visual glow multiplier when linked */
  resonanceGlow: number;
  /** 0..1 fade-in opacity on spawn */
  spawnAlpha: number;
  /** Trail points for delicate water wake */
  wake: Vec2[];
}

export interface ResonanceLink {
  aId: number;
  bId: number;
  ax: number;
  ay: number;
  bx: number;
  by: number;
  /** 0..1 strength based on distance inside resonance range */
  strength: number;
  /** Warmth sharing color hue blend */
  hasElder: boolean;
  hasLotus: boolean;
}

export interface ShrineGate {
  id: string;
  /** Normalized world coordinate (0..1 of logical river) */
  x: number;
  y: number;
  height: number;
  /** Bonus multiplier for reaching a higher-risk Sanctuary gate */
  multiplier: number;
  label: string;
  /** If true, renders with ornate jade/gold sanctuary accents */
  sanctuary?: boolean;
  /** Optional vertical oscillation for Endless or Stage IV */
  oscillateAmp?: number;
  oscillateSpeed?: number;
  oscillatePhase?: number;
  /** Pulse feedback timer when lanterns arrive */
  pulseTimer: number;
}

export interface RockObstacle {
  x: number;
  y: number;
  radius: number;
  seed: number;
  hasStoneLantern?: boolean;
}

export interface MistBank {
  id: number;
  x: number;
  y: number;
  rx: number;
  ry: number;
  baseY: number;
  driftSpeed: number;
  phase: number;
  /** Temporary attenuation caused by player's Resonance Ripple (0..1) */
  dispersed: number;
  chillRate: number;
}

export interface WindSquall {
  id: number;
  x: number;
  y: number;
  width: number;
  height: number;
  dirX: number;
  dirY: number;
  strength: number;
  /** Active cycle timer */
  timer: number;
  cycleDuration: number;
  activeDuration: number;
  telegraphDuration: number;
  /** Computed 0..1 intensity */
  intensity: number;
  isTelegraphing: boolean;
}

export interface ShadowVortex {
  id: number;
  x: number;
  y: number;
  radius: number;
  pullStrength: number;
  spinAngle: number;
  /** Temporary weakening from Resonance Ripple */
  calmed: number;
}

export interface FlowRibbonPoint {
  x: number;
  y: number;
  dx: number;
  dy: number;
  age: number;
  life: number;
}

export interface FlowRibbon {
  id: number;
  points: FlowRibbonPoint[];
  alpha: number;
}

export interface RippleWave {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  alpha: number;
  color: string;
  lineWidth: number;
  /** Player-cast golden resonance ripples affect mist/vortices/lanterns */
  isResonance?: boolean;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  age: number;
  life: number;
  color: string;
  kind: 'spark' | 'petal' | 'ember' | 'steam' | 'star' | 'ink';
  rotation: number;
  vRot: number;
}

export interface AscendingLantern {
  x: number;
  y: number;
  vx: number;
  vy: number;
  kind: LanternKind;
  scale: number;
  alpha: number;
  age: number;
  life: number;
  swayPhase: number;
}

export interface FloatingCallout {
  x: number;
  y: number;
  text: string;
  subtext?: string;
  color: string;
  age: number;
  life: number;
  scale: number;
}

export interface SpawnEvent {
  time: number;
  kind: LanternKind;
  /** Normalized Y inside playable river channel (0..1) */
  yNorm: number;
}

export interface StageDefinition {
  index: number;
  roman: string;
  name: string;
  japaneseName: string;
  subtitle: string;
  /** Lanterns required to complete the stage */
  targetDelivered: number;
  /** Maximum lanterns allowed to extinguish before stage fails */
  maxLost: number;
  /** Base river drift speed (world px/sec) */
  baseCurrent: number;
  /** Ambient warmth drain per second for solitary lanterns */
  baseDrain: number;
  /** Total wave spawn list (loops gently if player hasn't reached target yet) */
  spawns: SpawnEvent[];
  shrines: Omit<ShrineGate, 'pulseTimer'>[];
  rocks: RockObstacle[];
  mist: Omit<MistBank, 'id' | 'baseY' | 'dispersed'>[];
  squalls: Omit<WindSquall, 'id' | 'timer' | 'intensity' | 'isTelegraphing'>[];
  vortices: Omit<ShadowVortex, 'id' | 'spinAngle' | 'calmed'>[];
  /** Hint prompt shown early in stage */
  tip?: string;
  /** Accent sky tint shift */
  skyTop: string;
  skyBottom: string;
  riverTop: string;
  riverBottom: string;
}

export interface HUDState {
  phase: GamePhase;
  mode: GameMode;
  stageIndex: number;
  stageRoman: string;
  stageName: string;
  stageJapanese: string;
  score: number;
  highScore: number;
  delivered: number;
  targetDelivered: number;
  lost: number;
  maxLost: number;
  ink: number;
  rippleCooldown: number; // 0 ready, 0..1 cooling
  activeClusters: number;
  bestCluster: number;
  currentMaxCluster: number;
  harmonyChain: number;
  moonPhaseName: string;
  moonPhaseIndex: number;
  elapsedTime: number;
  starsEarned: number;
  muted: boolean;
  tip: string | null;
  totalLanternsEverGuided: number;
  stageResults: StageResult[];
}

export interface StageResult {
  stageIndex: number;
  stars: number;
  score: number;
  delivered: number;
  lost: number;
  maxCluster: number;
}

export interface PersistentData {
  highScore: number;
  bestCluster: number;
  totalGuided: number;
  stageStars: number[];
  unlockedStage: number;
  muted: boolean;
}
