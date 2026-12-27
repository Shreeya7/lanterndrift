export type PageRoute = 'river' | 'wishes' | 'chimes' | 'atelier' | 'journal';

export type LanternTheme = 'wish' | 'elder' | 'lotus' | 'sakura';

export type CharacterArchetype = 'traveler' | 'kitsune' | 'crane' | 'cat';

export interface SavedWish {
  id: string;
  text: string;
  author: string;
  theme: LanternTheme;
  createdAt: number;
  /** Sky X fraction 0.08..0.92 */
  skyX: number;
  /** Sky Y fraction 0.1..0.52 */
  skyY: number;
  scale: number;
  swaySeed: number;
}

export interface AtelierItem {
  id: string;
  kind:
    | 'lantern-wish'
    | 'lantern-elder'
    | 'lantern-lotus'
    | 'lantern-sakura'
    | 'crane'
    | 'torii'
    | 'jar'
    | 'branch'
    | 'chime'
    | 'pebble'
    | 'word';
  x: number; // 0..1 normalized
  y: number; // 0..1 normalized
  scale: number;
  rotation: number; // degrees
  lit: boolean;
  label?: string;
  zIndex: number;
}

export interface FestivalBadge {
  id: string;
  title: string;
  kanji: string;
  desc: string;
  icon: string;
}

export interface FestivalStoreState {
  highScore: number;
  bestCluster: number;
  totalGuided: number;
  stageStars: number[];
  unlockedStage: number;
  muted: boolean;
  petals: number;
  wishes: SavedWish[];
  chimeHighScore: number;
  chimeBestCombo: number;
  chimeSongsCompleted: number;
  atelierItems: AtelierItem[];
  atelierSky: 'indigo' | 'twilight' | 'jade' | 'dawn';
  selectedCharacter: CharacterArchetype;
  unlockedBadges: string[];
}

export const FESTIVAL_BADGES: FestivalBadge[] = [
  { id: 'first-drift', kanji: '流', title: 'Current Painter', desc: 'Guide your first lantern safely to a Shrine Gate.', icon: '🌊' },
  { id: 'harmony-trio', kanji: '和', title: 'Harmony Weaver', desc: 'Link 3 or more lanterns into a warm Wish Ascent cluster.', icon: '✨' },
  { id: 'first-wish', kanji: '願', title: 'First Whisper', desc: 'Light and release a glowing wish into the night sky.', icon: '🏮' },
  { id: 'sky-keeper', kanji: '星', title: 'Star Keeper', desc: 'Release 5 wishes so they illuminate the sky together.', icon: '🌌' },
  { id: 'chime-heart', kanji: '音', title: 'Bell Listener', desc: 'Score 1,200+ or reach a ×12 combo in Star Chimes.', icon: '🎐' },
  { id: 'artisan', kanji: '工', title: 'Lantern Artisan', desc: 'Arrange 5 or more glowing treasures in the Atelier.', icon: '🪷' },
  { id: 'dawn-master', kanji: '満', title: 'Festival Guardian', desc: 'Earn stars across all 4 stages of the River Journey.', icon: '🌕' },
];

const DEFAULT_ATELIER: AtelierItem[] = [
  { id: 'seed-torii', kind: 'torii', x: 0.5, y: 0.54, scale: 1.05, rotation: 0, lit: true, zIndex: 2 },
  { id: 'seed-branch', kind: 'branch', x: 0.17, y: 0.25, scale: 1.05, rotation: -6, lit: true, zIndex: 3 },
  { id: 'seed-chime', kind: 'chime', x: 0.26, y: 0.34, scale: 1.0, rotation: 0, lit: true, zIndex: 5 },
  { id: 'seed-wish', kind: 'lantern-wish', x: 0.38, y: 0.62, scale: 1.05, rotation: 0, lit: true, zIndex: 6 },
  { id: 'seed-lotus', kind: 'lantern-lotus', x: 0.62, y: 0.68, scale: 1.0, rotation: 0, lit: true, zIndex: 6 },
  { id: 'seed-sakura', kind: 'lantern-sakura', x: 0.72, y: 0.42, scale: 0.95, rotation: 0, lit: true, zIndex: 5 },
  { id: 'seed-crane', kind: 'crane', x: 0.64, y: 0.28, scale: 0.9, rotation: -12, lit: true, zIndex: 7 },
  { id: 'seed-jar', kind: 'jar', x: 0.46, y: 0.74, scale: 0.95, rotation: 0, lit: true, zIndex: 6 },
  { id: 'seed-word', kind: 'word', x: 0.5, y: 0.22, scale: 1.0, rotation: 0, lit: true, label: '光 · Peace', zIndex: 8 },
];

const DEFAULT_WISHES: SavedWish[] = [
  {
    id: 'starter-1',
    text: 'May gentle light meet every wandering heart tonight.',
    author: 'Shrine Keeper',
    theme: 'wish',
    createdAt: Date.now() - 1000 * 60 * 18,
    skyX: 0.26,
    skyY: 0.24,
    scale: 0.96,
    swaySeed: 0.7,
  },
  {
    id: 'starter-2',
    text: 'Peace like still water, warmth like a shared flame.',
    author: 'Lantern Bearer',
    theme: 'lotus',
    createdAt: Date.now() - 1000 * 60 * 8,
    skyX: 0.74,
    skyY: 0.2,
    scale: 0.9,
    swaySeed: 2.1,
  },
];

const STORE_KEY = 'lantern_drift_save_v1';

type StoreListener = (state: FestivalStoreState) => void;
type BadgeListener = (badge: FestivalBadge) => void;

class FestivalStore {
  private state: FestivalStoreState;
  private listeners = new Set<StoreListener>();
  private badgeListeners = new Set<BadgeListener>();

  constructor() {
    this.state = this.load();
  }

  public get(): FestivalStoreState {
    return this.state;
  }

  public subscribe(fn: StoreListener): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  public onBadgeUnlock(fn: BadgeListener): () => void {
    this.badgeListeners.add(fn);
    return () => this.badgeListeners.delete(fn);
  }

  public update(mutator: (s: FestivalStoreState) => void): void {
    mutator(this.state);
    this.checkBadges();
    this.persist();
    this.listeners.forEach((fn) => fn(this.state));
  }

  public addPetals(amount: number): void {
    if (amount <= 0) return;
    this.state.petals += Math.round(amount);
    this.persist();
    this.listeners.forEach((fn) => fn(this.state));
  }

  public addWish(wish: SavedWish): void {
    this.state.wishes.unshift(wish);
    if (this.state.wishes.length > 40) {
      this.state.wishes = this.state.wishes.slice(0, 40);
    }
    this.state.petals += 18;
    this.checkBadges();
    this.persist();
    this.listeners.forEach((fn) => fn(this.state));
  }

  public removeWish(id: string): void {
    this.state.wishes = this.state.wishes.filter((w) => w.id !== id);
    this.persist();
    this.listeners.forEach((fn) => fn(this.state));
  }

  public recordChimeRun(score: number, bestCombo: number, completed: boolean): void {
    if (score > this.state.chimeHighScore) this.state.chimeHighScore = score;
    if (bestCombo > this.state.chimeBestCombo) this.state.chimeBestCombo = bestCombo;
    if (completed) this.state.chimeSongsCompleted++;
    this.state.petals += Math.max(8, Math.round(score / 85));
    this.checkBadges();
    this.persist();
    this.listeners.forEach((fn) => fn(this.state));
  }

  public saveAtelier(items: AtelierItem[], sky: FestivalStoreState['atelierSky']): void {
    this.state.atelierItems = items;
    this.state.atelierSky = sky;
    this.checkBadges();
    this.persist();
    this.listeners.forEach((fn) => fn(this.state));
  }

  public unlockBadge(id: string): void {
    if (this.state.unlockedBadges.includes(id)) return;
    const badge = FESTIVAL_BADGES.find((b) => b.id === id);
    if (!badge) return;
    this.state.unlockedBadges.push(id);
    this.persist();
    this.badgeListeners.forEach((fn) => fn(badge));
  }

  private checkBadges(): void {
    if (this.state.totalGuided >= 1) this.unlockBadge('first-drift');
    if (this.state.bestCluster >= 3) this.unlockBadge('harmony-trio');
    if (this.state.wishes.length >= 3) this.unlockBadge('first-wish');
    if (this.state.wishes.length >= 7) this.unlockBadge('sky-keeper');
    if (this.state.chimeHighScore >= 1200 || this.state.chimeBestCombo >= 12) this.unlockBadge('chime-heart');
    if (this.state.atelierItems.length >= 5) this.unlockBadge('artisan');
    if (this.state.stageStars.filter((st) => st > 0).length >= 4) this.unlockBadge('dawn-master');
  }

  private load(): FestivalStoreState {
    try {
      const raw = localStorage.getItem(STORE_KEY);
      if (!raw) return this.defaults();
      const p = JSON.parse(raw) as Partial<FestivalStoreState>;
      const base = this.defaults();
      return {
        highScore: Number(p.highScore ?? 0),
        bestCluster: Number(p.bestCluster ?? 0),
        totalGuided: Number(p.totalGuided ?? 0),
        stageStars: Array.isArray(p.stageStars) && p.stageStars.length === 4 ? p.stageStars : base.stageStars,
        unlockedStage: 3,
        muted: Boolean(p.muted ?? false),
        petals: Number(p.petals ?? 24),
        wishes: Array.isArray(p.wishes) && p.wishes.length > 0 ? p.wishes : base.wishes,
        chimeHighScore: Number(p.chimeHighScore ?? 0),
        chimeBestCombo: Number(p.chimeBestCombo ?? 0),
        chimeSongsCompleted: Number(p.chimeSongsCompleted ?? 0),
        atelierItems: Array.isArray(p.atelierItems) && p.atelierItems.length > 0 ? p.atelierItems : base.atelierItems,
        atelierSky: p.atelierSky ?? 'indigo',
        selectedCharacter: p.selectedCharacter ?? 'traveler',
        unlockedBadges: Array.isArray(p.unlockedBadges) ? p.unlockedBadges : [],
      };
    } catch {
      return this.defaults();
    }
  }

  private defaults(): FestivalStoreState {
    return {
      highScore: 0,
      bestCluster: 0,
      totalGuided: 0,
      stageStars: [0, 0, 0, 0],
      unlockedStage: 3,
      muted: false,
      petals: 24,
      wishes: DEFAULT_WISHES.map((w) => ({ ...w })),
      chimeHighScore: 0,
      chimeBestCombo: 0,
      chimeSongsCompleted: 0,
      atelierItems: DEFAULT_ATELIER.map((item) => ({ ...item })),
      atelierSky: 'indigo',
      selectedCharacter: 'traveler',
      unlockedBadges: [],
    };
  }

  private persist(): void {
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify(this.state));
    } catch {
      // Ignore storage errors
    }
  }
}

export const festivalStore = new FestivalStore();
