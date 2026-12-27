import { AudioEngine } from '../audio/AudioEngine';
import {
  INK_DRAW_COST_PER_PX,
  INK_MAX,
  INK_REGEN_RATE,
  MOON_PHASES,
  RIPPLE_COOLDOWN,
  RIPPLE_MAX_RADIUS,
  RIPPLE_WARMTH_BOOST,
  RIVER_BOTTOM,
  RIVER_TOP,
  WORLD_WIDTH,
} from '../core/constants';
import { clamp } from '../core/math';
import { festivalStore } from '../core/store';
import type {
  GameMode,
  GamePhase,
  HUDState,
  PersistentData,
  ShrineGate,
  StageResult,
} from '../core/types';
import { Renderer } from '../render/Renderer';
import { FlowField } from './FlowField';
import { HazardSystem } from './HazardSystem';
import { LanternSystem } from './LanternSystem';
import { ParticleSystem } from './ParticleSystem';
import { STAGES, pickEndlessLanternKind } from './stages';

export type HUDListener = (state: HUDState) => void;

const DEFAULT_SAVE: PersistentData = {
  highScore: 0,
  bestCluster: 0,
  totalGuided: 0,
  stageStars: [0, 0, 0, 0],
  unlockedStage: 3, // Allow judges to try any stage while tracking earned stars
  muted: false,
};

/**
 * Main simulation controller owning the animation loop, input handling,
 * Festival Journey & Endless modes, and state emission to the minimal UI layer.
 */
export class GameEngine {
  private renderer: Renderer;
  private audio: AudioEngine;
  private flowField = new FlowField();
  private lanterns = new LanternSystem();
  private hazards = new HazardSystem();
  private particles = new ParticleSystem();

  private phase: GamePhase = 'title';
  private mode: GameMode = 'journey';
  private stageIndex = 0;
  private shrines: ShrineGate[] = [];
  private shrineBaseY = new Map<string, number>();

  private elapsedTime = 0;
  private stageTime = 0;
  private lastFrameMs = 0;
  private rafId = 0;
  private hudEmitAccum = 0;
  private screenShake = 0;

  private score = 0;
  private delivered = 0;
  private lost = 0;
  private maxCluster = 1;
  private currentMaxCluster = 0;
  private activeClusters = 0;
  private harmonyChain = 0;
  private ink = INK_MAX;
  private rippleTimer = 0; // countdown seconds until ready
  private starsEarned = 0;
  private hasInteracted = false;

  private spawnCursor = 0;
  private spawnLoopOffset = 0;
  private endlessSpawnTimer = 0;
  private moonPhaseIndex = 0;
  private titleSpawnTimer = 0;

  private isDrawing = false;
  private lastPointerWorld = { x: 0, y: 0 };
  private pointerWorld = { x: WORLD_WIDTH * 0.5, y: (RIVER_TOP + RIVER_BOTTOM) * 0.5 };
  private lastTapAt = 0;

  private save: PersistentData;
  private stageResults: StageResult[] = [];
  private onHUD: HUDListener;

  constructor(canvas: HTMLCanvasElement, onHUD: HUDListener) {
    this.save = this.loadSave();
    this.renderer = new Renderer(canvas);
    this.audio = new AudioEngine(this.save.muted);
    this.onHUD = onHUD;

    this.setupTitleScene();
    this.bindEvents(canvas);
    this.emitHUD();
    this.lastFrameMs = performance.now();
    this.rafId = requestAnimationFrame(this.loop);
  }

  public refreshHUD(): void {
    this.emitHUD();
  }

  private resizeHandler = () => this.renderer.resize();
  private keydownHandler: ((e: KeyboardEvent) => void) | null = null;
  private isActive = true;

  public setActive(active: boolean): void {
    this.isActive = active;
    if (!active && this.phase === 'playing') {
      this.togglePause();
    }
    if (active) {
      this.renderer.resize();
      this.lastFrameMs = performance.now();
    }
  }

  public getAudio(): AudioEngine {
    return this.audio;
  }

  public destroy(): void {
    cancelAnimationFrame(this.rafId);
    window.removeEventListener('resize', this.resizeHandler);
    if (this.keydownHandler) {
      window.removeEventListener('keydown', this.keydownHandler);
    }
  }

  public startJourney(stageIndex = 0): void {
    this.audio.unlock();
    this.mode = 'journey';
    this.stageIndex = clamp(stageIndex, 0, STAGES.length - 1);
    if (stageIndex === 0) {
      this.stageResults = [];
    }
    this.resetSimulationForPlay();
    this.loadStage(this.stageIndex);
    this.phase = 'playing';
    this.emitHUD();
  }

  public startNextStage(): void {
    if (this.stageIndex + 1 < STAGES.length) {
      this.startJourney(this.stageIndex + 1);
    } else {
      this.returnToTitle();
    }
  }

  public startEndless(): void {
    this.audio.unlock();
    this.mode = 'endless';
    this.moonPhaseIndex = 0;
    this.resetSimulationForPlay();
    this.hazards.loadEndlessLayout(0);
    this.shrines = [
      {
        id: 'eternal-sanctuary',
        x: WORLD_WIDTH - 96,
        y: (RIVER_TOP + RIVER_BOTTOM) * 0.5,
        height: 152,
        multiplier: 1.25,
        label: 'Eternal Gate',
        sanctuary: true,
        oscillateAmp: 95,
        oscillateSpeed: 0.25,
        oscillatePhase: 0,
        pulseTimer: 0,
      },
    ];
    this.shrineBaseY.clear();
    this.shrines.forEach((s) => this.shrineBaseY.set(s.id, s.y));

    // Warm welcoming opening trio
    this.lanterns.spawn('elder', 0.45, 70);
    this.lanterns.spawn('wish', 0.32, 110);
    this.lanterns.spawn('lotus', 0.62, 130);
    this.endlessSpawnTimer = 2.6;
    this.phase = 'playing';
    this.emitHUD();
  }

  public restartCurrent(): void {
    this.audio.unlock();
    if (this.mode === 'endless') {
      this.startEndless();
    } else {
      this.startJourney(this.stageIndex);
    }
  }

  public togglePause(): void {
    if (this.phase === 'playing') {
      this.phase = 'paused';
      this.isDrawing = false;
      this.flowField.endStroke();
      this.emitHUD();
    } else if (this.phase === 'paused') {
      this.phase = 'playing';
      this.lastFrameMs = performance.now();
      this.emitHUD();
    }
  }

  public returnToTitle(): void {
    this.phase = 'title';
    this.isDrawing = false;
    this.flowField.endStroke();
    this.setupTitleScene();
    this.emitHUD();
  }

  public toggleMute(): boolean {
    this.audio.unlock();
    const muted = this.audio.toggleMute();
    this.save.muted = muted;
    this.persistSave();
    this.emitHUD();
    return muted;
  }

  /** Cast a Golden Resonance Ripple manually (from button, Shift, Space, or right-click). */
  public triggerRipple(atX?: number, atY?: number): boolean {
    if (this.phase !== 'playing' || this.rippleTimer > 0) return false;
    this.audio.unlock();

    const rx = clamp(atX ?? this.pointerWorld.x, 80, WORLD_WIDTH - 80);
    const ry = clamp(atY ?? this.pointerWorld.y, RIVER_TOP + 24, RIVER_BOTTOM - 24);

    this.rippleTimer = RIPPLE_COOLDOWN;
    this.particles.addRipple(rx, ry, RIPPLE_MAX_RADIUS, 'rgba(255, 224, 148, 0.92)', 3.2, true);
    this.screenShake = Math.max(this.screenShake, 0.32);
    this.audio.playRipplePulse();

    // Instant mild boost for lanterns inside immediate core
    for (const l of this.lanterns.lanterns) {
      if (Math.hypot(l.x - rx, l.y - ry) < 88) {
        l.warmth = Math.min(l.maxWarmth, l.warmth + RIPPLE_WARMTH_BOOST * 0.6);
      }
    }
    this.particles.addCallout(rx, ry - 18, 'Warm Ripple', '#ffe6a3', undefined, 0.86);
    this.emitHUD();
    return true;
  }

  public getStageStars(): number[] {
    return [...this.save.stageStars];
  }

  private resetSimulationForPlay(): void {
    this.flowField.clear();
    this.lanterns.clear();
    this.particles.clear();
    this.score = 0;
    this.delivered = 0;
    this.lost = 0;
    this.maxCluster = 1;
    this.currentMaxCluster = 0;
    this.activeClusters = 0;
    this.harmonyChain = 0;
    this.ink = INK_MAX;
    this.rippleTimer = 0;
    this.starsEarned = 0;
    this.stageTime = 0;
    this.spawnCursor = 0;
    this.spawnLoopOffset = 0;
    this.hasInteracted = false;
    this.isDrawing = false;
    this.screenShake = 0;
  }

  private loadStage(idx: number): void {
    const stage = STAGES[idx];
    this.hazards.loadFromStage(stage);
    this.shrines = stage.shrines.map((s) => ({ ...s, pulseTimer: 0 }));
    this.shrineBaseY.clear();
    this.shrines.forEach((s) => this.shrineBaseY.set(s.id, s.y));
  }

  private setupTitleScene(): void {
    this.flowField.clear();
    this.lanterns.clear();
    this.particles.clear();
    this.hazards.loadFromStage({
      ...STAGES[0],
      rocks: [{ x: 510, y: 505, radius: 34, seed: 19, hasStoneLantern: true }],
      mist: [],
      squalls: [],
      vortices: [],
    });
    this.shrines = [
      { id: 'title-gate', x: WORLD_WIDTH - 96, y: (RIVER_TOP + RIVER_BOTTOM) * 0.5, height: 158, multiplier: 1, label: 'Shrine Gate', pulseTimer: 0 },
    ];
    this.shrineBaseY.clear();
    this.shrines.forEach((s) => this.shrineBaseY.set(s.id, s.y));
    // Pre-populate ambient drifting lanterns for immediate visual warmth on launch
    this.lanterns.spawn('elder', 0.42, 180);
    this.lanterns.spawn('wish', 0.28, 290);
    this.lanterns.spawn('lotus', 0.62, 410);
    this.lanterns.spawn('wish', 0.48, 560);
    this.lanterns.spawn('wish', 0.34, 780);
    this.lanterns.spawn('elder', 0.6, 940);
    this.titleSpawnTimer = 2.0;
  }

  private bindEvents(canvas: HTMLCanvasElement): void {
    window.addEventListener('resize', this.resizeHandler);

    const startDraw = (clientX: number, clientY: number) => {
      this.audio.unlock();
      if (this.phase !== 'playing') return;
      const world = this.renderer.screenToWorld(clientX, clientY);
      this.pointerWorld = world;
      this.lastPointerWorld = world;
      this.isDrawing = true;
      this.hasInteracted = true;
      this.flowField.beginStroke(world.x, world.y);
      this.particles.addRipple(world.x, world.y, 44, 'rgba(247, 217, 150, 0.42)', 1.5);
    };

    const moveDraw = (clientX: number, clientY: number) => {
      const world = this.renderer.screenToWorld(clientX, clientY);
      this.pointerWorld = world;
      if (this.phase !== 'playing' || !this.isDrawing) return;

      const d = Math.hypot(world.x - this.lastPointerWorld.x, world.y - this.lastPointerWorld.y);
      if (d < 2.5) return;

      const cost = d * INK_DRAW_COST_PER_PX;
      if (this.ink >= 2) {
        this.ink = Math.max(0, this.ink - cost);
        this.flowField.applyStroke(this.lastPointerWorld.x, this.lastPointerWorld.y, world.x, world.y);
        const speed = Math.min(400, d * 24);
        this.audio.playWaterStroke(speed);
        if (Math.random() < 0.72) {
          this.particles.spawnStrokeSpark(
            world.x,
            world.y,
            (world.x - this.lastPointerWorld.x) / d,
            (world.y - this.lastPointerWorld.y) / d,
          );
        }
      }
      this.lastPointerWorld = world;
    };

    const endDraw = () => {
      if (!this.isDrawing) return;
      this.isDrawing = false;
      this.flowField.endStroke();
    };

    canvas.addEventListener('pointerdown', (e) => {
      if (e.button === 2) {
        e.preventDefault();
        const world = this.renderer.screenToWorld(e.clientX, e.clientY);
        this.triggerRipple(world.x, world.y);
        return;
      }
      canvas.setPointerCapture(e.pointerId);

      // Double-tap on touch/mouse triggers a convenient Golden Ripple
      const now = performance.now();
      if (now - this.lastTapAt < 280 && this.phase === 'playing') {
        const world = this.renderer.screenToWorld(e.clientX, e.clientY);
        this.triggerRipple(world.x, world.y);
      }
      this.lastTapAt = now;

      startDraw(e.clientX, e.clientY);
    });

    canvas.addEventListener('pointermove', (e) => moveDraw(e.clientX, e.clientY));
    canvas.addEventListener('pointerup', endDraw);
    canvas.addEventListener('pointercancel', endDraw);
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());

    this.keydownHandler = (e: KeyboardEvent) => {
      if (!this.isActive || e.repeat) return;
      if (e.key === 'Shift' || e.key === ' ') {
        if (this.phase === 'playing') {
          e.preventDefault();
          this.triggerRipple();
        }
      } else if (e.key === 'Escape' || e.key.toLowerCase() === 'p') {
        if (this.phase === 'playing' || this.phase === 'paused') {
          this.togglePause();
        }
      } else if (e.key.toLowerCase() === 'r') {
        if (this.phase === 'playing' || this.phase === 'paused' || this.phase === 'game_over') {
          this.restartCurrent();
        }
      } else if (e.key.toLowerCase() === 'm') {
        this.toggleMute();
      }
    };
    window.addEventListener('keydown', this.keydownHandler);
  }

  private loop = (nowMs: number): void => {
    const rawDt = (nowMs - this.lastFrameMs) / 1000;
    this.lastFrameMs = nowMs;
    if (!this.isActive) {
      this.rafId = requestAnimationFrame(this.loop);
      return;
    }
    const dt = clamp(rawDt, 0.001, 0.05);

    this.elapsedTime += dt;
    this.screenShake = Math.max(0, this.screenShake - dt * 1.4);

    if (this.phase === 'title') {
      this.updateTitle(dt);
    } else if (this.phase === 'playing') {
      this.updatePlay(dt);
    } else {
      // Keep gentle visual particles & ascending sky lanterns alive on result/pause screens
      this.particles.update(dt * (this.phase === 'paused' ? 0.15 : 1), this.elapsedTime);
    }

    const theme = this.getActiveTheme();
    this.renderer.render({
      elapsedTime: this.elapsedTime,
      skyTop: theme.skyTop,
      skyBottom: theme.skyBottom,
      riverTop: theme.riverTop,
      riverBottom: theme.riverBottom,
      lanterns: this.lanterns,
      hazards: this.hazards,
      flowField: this.flowField,
      particles: this.particles,
      shrines: this.shrines,
      showGuideHint: this.mode === 'journey' && this.stageIndex === 0 && !this.hasInteracted && this.stageTime < 14,
      isTitle: this.phase === 'title',
      screenShake: this.screenShake,
    });

    this.hudEmitAccum += dt;
    if (this.hudEmitAccum >= 0.09) {
      this.hudEmitAccum = 0;
      this.emitHUD();
    }

    this.rafId = requestAnimationFrame(this.loop);
  };

  private updateTitle(dt: number): void {
    this.titleSpawnTimer -= dt;
    if (this.titleSpawnTimer <= 0 && this.lanterns.lanterns.length < 9) {
      this.titleSpawnTimer = 2.4;
      const kinds = ['wish', 'wish', 'elder', 'lotus'] as const;
      this.lanterns.spawn(kinds[Math.floor(Math.random() * kinds.length)], 0.18 + Math.random() * 0.64);
    }
    this.flowField.update(dt);
    this.hazards.update(dt, this.elapsedTime);
    const events = this.lanterns.update(dt, this.elapsedTime, 34, 0, this.flowField, this.hazards, this.shrines);
    for (const d of events.delivered) {
      this.particles.spawnAscendingLantern(d.shrine.x, d.lantern.y, d.lantern.kind, 0.9);
      this.particles.addRipple(d.shrine.x, d.lantern.y, 70, 'rgba(255, 212, 130, 0.35)', 1.5);
    }
    this.particles.update(dt, this.elapsedTime);
  }

  private updatePlay(dt: number): void {
    this.stageTime += dt;

    // Resource regeneration
    this.ink = Math.min(INK_MAX, this.ink + INK_REGEN_RATE * dt * (this.isDrawing ? 0.25 : 1));
    if (this.rippleTimer > 0) {
      this.rippleTimer = Math.max(0, this.rippleTimer - dt);
    }

    // Oscillate moving shrine gates & decay arrival pulse glow
    for (const s of this.shrines) {
      if (s.oscillateAmp && s.oscillateSpeed) {
        const base = this.shrineBaseY.get(s.id) ?? s.y;
        s.y = clamp(
          base + Math.sin(this.stageTime * s.oscillateSpeed + (s.oscillatePhase ?? 0)) * s.oscillateAmp,
          RIVER_TOP + s.height * 0.52,
          RIVER_BOTTOM - s.height * 0.52,
        );
      }
      if (s.pulseTimer > 0) s.pulseTimer = Math.max(0, s.pulseTimer - dt * 2.2);
    }

    // Expanding Resonance Ripples interact dynamically with mist, vortices, and lanterns
    for (const r of this.particles.ripples) {
      if (r.isResonance) {
        this.lanterns.applyRippleBoost(r.x, r.y, r.radius, RIPPLE_WARMTH_BOOST);
        this.hazards.applyRippleCalm(r.x, r.y, r.radius);
      }
    }

    // Spawn logic for Journey vs Endless
    if (this.mode === 'journey') {
      const stage = STAGES[this.stageIndex];
      const nextEv = stage.spawns[this.spawnCursor];
      if (nextEv && this.stageTime >= nextEv.time + this.spawnLoopOffset) {
        this.lanterns.spawn(nextEv.kind, nextEv.yNorm);
        this.spawnCursor++;
        if (this.spawnCursor >= stage.spawns.length) {
          this.spawnCursor = 0;
          this.spawnLoopOffset = this.stageTime + 1.8;
        }
      }
      // Keep the river lively if player clears lanterns very quickly
      if (this.lanterns.lanterns.length === 0 && this.delivered < stage.targetDelivered) {
        this.lanterns.spawn('wish', 0.35 + Math.random() * 0.3);
      }
    } else {
      // Endless Festival Mode with Moon Phase escalation every 32 seconds
      const nextPhase = Math.floor(this.stageTime / 32) % MOON_PHASES.length;
      if (nextPhase !== this.moonPhaseIndex) {
        this.moonPhaseIndex = nextPhase;
        this.hazards.loadEndlessLayout(nextPhase);
        this.particles.addCallout(
          WORLD_WIDTH * 0.5,
          RIVER_TOP + 54,
          MOON_PHASES[nextPhase].name,
          '#ffe6a3',
          'Festival Phase Shift',
          1.15,
        );
        this.audio.playStageClear();
      }
      this.endlessSpawnTimer -= dt;
      const interval = Math.max(1.55, 2.95 - this.stageTime * 0.0085);
      if (this.endlessSpawnTimer <= 0 && this.lanterns.lanterns.length < 11) {
        this.endlessSpawnTimer = interval;
        const kind = pickEndlessLanternKind(this.stageTime);
        this.lanterns.spawn(kind, 0.16 + Math.random() * 0.68);
      }
    }

    const stage = STAGES[this.stageIndex];
    const baseCurrent = this.mode === 'journey' ? stage.baseCurrent : 38 + Math.min(20, this.stageTime * 0.09);
    const baseDrain = this.mode === 'journey' ? stage.baseDrain : 3.2 + Math.min(2.2, this.stageTime * 0.011);

    this.flowField.update(dt);
    this.hazards.update(dt, this.elapsedTime);
    const events = this.lanterns.update(
      dt,
      this.elapsedTime,
      baseCurrent,
      baseDrain,
      this.flowField,
      this.hazards,
      this.shrines,
    );

    this.activeClusters = events.activeClusters;
    this.currentMaxCluster = events.currentMaxCluster;
    if (events.currentMaxCluster > this.maxCluster) {
      this.maxCluster = events.currentMaxCluster;
    }
    if (events.newLinksCount > 0) {
      this.audio.playResonanceLink(events.currentMaxCluster);
    }

    // Handle delivered lanterns
    for (const item of events.delivered) {
      const { lantern, shrine, clusterSize } = item;
      this.delivered++;
      this.harmonyChain++;
      shrine.pulseTimer = 1;

      const kindBonus = lantern.kind === 'lotus' ? 160 : lantern.kind === 'elder' ? 130 : 100;
      const clusterMult = clusterSize >= 2 ? 1 + (clusterSize - 1) * 0.75 : 1;
      const chainBonus = Math.min(1.5, 1 + this.harmonyChain * 0.05);
      const earned = Math.round(kindBonus * clusterMult * shrine.multiplier * chainBonus);
      this.score += earned;

      if (lantern.kind === 'lotus') {
        this.ink = Math.min(INK_MAX, this.ink + 36);
        // Lotus also gently warms every remaining lantern on the river
        for (const rem of this.lanterns.lanterns) {
          rem.warmth = Math.min(rem.maxWarmth, rem.warmth + 18);
        }
      }

      this.particles.spawnDeliveryBurst(shrine.x, lantern.y, lantern.kind, clusterSize);
      this.particles.spawnAscendingLantern(shrine.x - 10, lantern.y, lantern.kind, clusterSize >= 3 ? 1.25 : 0.95);
      this.audio.playShrineArrival(clusterSize, shrine.sanctuary);

      if (clusterSize >= 3) {
        this.screenShake = Math.max(this.screenShake, 0.28);
        this.particles.addCallout(
          shrine.x - 42,
          lantern.y - 16,
          `+${earned}`,
          '#fff0b5',
          `Wish Ascent ×${clusterSize}!`,
          1.18,
        );
      } else if (clusterSize === 2) {
        this.particles.addCallout(shrine.x - 42, lantern.y - 12, `+${earned}`, '#ffd57a', 'Harmony ×2', 1.0);
      } else {
        this.particles.addCallout(shrine.x - 36, lantern.y - 10, `+${earned}`, '#ffe9b8', undefined, 0.9);
      }

      // Persist high score & total lanterns guided
      this.save.totalGuided++;
      if (this.score > this.save.highScore) this.save.highScore = this.score;
      if (this.maxCluster > this.save.bestCluster) this.save.bestCluster = this.maxCluster;
      festivalStore.addPetals(clusterSize >= 3 ? 6 : 2);
      this.persistSave();
    }

    // Handle extinguished lanterns
    for (const ex of events.extinguished) {
      this.lost++;
      this.harmonyChain = 0;
      this.particles.spawnExtinguish(Math.min(ex.x, WORLD_WIDTH - 24), ex.y);
      this.audio.playLanternExtinguish();
      this.particles.addCallout(
        Math.min(ex.x, WORLD_WIDTH - 64),
        ex.y - 10,
        'Extinguished',
        '#9db4d4',
        undefined,
        0.84,
      );
    }

    this.particles.update(dt, this.elapsedTime);

    // Check Journey Win / Fail or Endless Fail
    if (this.mode === 'journey') {
      if (this.delivered >= stage.targetDelivered) {
        this.completeStage();
      } else if (this.lost >= stage.maxLost) {
        this.phase = 'game_over';
        this.persistSave();
        this.emitHUD();
      }
    } else if (this.lost >= 6) {
      this.phase = 'game_over';
      this.persistSave();
      this.emitHUD();
    }
  }

  private completeStage(): void {
    const stage = STAGES[this.stageIndex];
    const perfectLoss = this.lost === 0;
    const goodLoss = this.lost <= Math.floor(stage.maxLost * 0.45);
    this.starsEarned = perfectLoss && this.maxCluster >= 3 ? 3 : goodLoss ? 2 : 1;

    if (this.starsEarned > (this.save.stageStars[this.stageIndex] ?? 0)) {
      this.save.stageStars[this.stageIndex] = this.starsEarned;
    }
    this.persistSave();

    this.stageResults[this.stageIndex] = {
      stageIndex: this.stageIndex,
      stars: this.starsEarned,
      score: this.score,
      delivered: this.delivered,
      lost: this.lost,
      maxCluster: this.maxCluster,
    };

    // Celebratory Yi Peng Wish Ascent wave for remaining lanterns on screen!
    for (const l of this.lanterns.lanterns) {
      this.particles.spawnAscendingLantern(l.x, l.y, l.kind, 1.15);
      this.particles.spawnDeliveryBurst(l.x, l.y, l.kind, 2);
    }
    this.lanterns.clear();
    this.audio.playStageClear();

    this.phase = this.stageIndex + 1 >= STAGES.length ? 'victory' : 'stage_clear';
    this.emitHUD();
  }

  private getActiveTheme() {
    if (this.mode === 'endless' && this.phase !== 'title') {
      return MOON_PHASES[this.moonPhaseIndex];
    }
    return STAGES[this.stageIndex];
  }

  private emitHUD(): void {
    const stage = STAGES[this.stageIndex];
    this.onHUD({
      phase: this.phase,
      mode: this.mode,
      stageIndex: this.stageIndex,
      stageRoman: stage.roman,
      stageName: this.mode === 'endless' ? 'Endless River' : stage.name,
      stageJapanese: this.mode === 'endless' ? '永遠の川' : stage.japaneseName,
      score: this.score,
      highScore: this.save.highScore,
      delivered: this.delivered,
      targetDelivered: this.mode === 'endless' ? 0 : stage.targetDelivered,
      lost: this.lost,
      maxLost: this.mode === 'endless' ? 6 : stage.maxLost,
      ink: this.ink,
      rippleCooldown: this.rippleTimer / RIPPLE_COOLDOWN,
      activeClusters: this.activeClusters,
      bestCluster: Math.max(this.save.bestCluster, this.maxCluster),
      currentMaxCluster: this.currentMaxCluster,
      harmonyChain: this.harmonyChain,
      moonPhaseName: MOON_PHASES[this.moonPhaseIndex].name,
      moonPhaseIndex: this.moonPhaseIndex,
      elapsedTime: this.stageTime,
      starsEarned: this.starsEarned,
      muted: this.audio.isMuted(),
      tip: this.phase === 'playing' && this.mode === 'journey' && this.stageTime < 9.5 ? stage.tip ?? null : null,
      totalLanternsEverGuided: this.save.totalGuided,
      stageResults: this.stageResults.filter(Boolean),
    });
  }

  private loadSave(): PersistentData {
    const s = festivalStore.get();
    return {
      ...DEFAULT_SAVE,
      highScore: s.highScore,
      bestCluster: s.bestCluster,
      totalGuided: s.totalGuided,
      stageStars: [...s.stageStars],
      muted: s.muted,
    };
  }

  private persistSave(): void {
    festivalStore.update((s) => {
      if (this.save.highScore > s.highScore) s.highScore = this.save.highScore;
      if (this.save.bestCluster > s.bestCluster) s.bestCluster = this.save.bestCluster;
      if (this.save.totalGuided > s.totalGuided) s.totalGuided = this.save.totalGuided;
      s.stageStars = this.save.stageStars.map((st, idx) => Math.max(st, s.stageStars[idx] ?? 0));
      s.muted = this.save.muted;
    });
  }
}
