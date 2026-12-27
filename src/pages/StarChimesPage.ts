import type { AudioEngine } from '../audio/AudioEngine';
import { festivalStore } from '../core/store';

interface FallingNote {
  lane: number; // 0..4
  targetTime: number; // song seconds
  hit: boolean;
  missed: boolean;
}

interface ChimeSong {
  id: string;
  name: string;
  kanji: string;
  bpm: number;
  notes: { beat: number; lane: number }[];
}

const LANE_KEYS = ['A', 'S', 'D', 'F', 'G'];
const LANE_LABELS = ['D', 'E', 'G', 'A', 'B'];
const LANE_COLORS = ['#ffbe55', '#ff9ec7', '#5ee6c5', '#9ec5ff', '#f0c6ff'];

const SONGS: ChimeSong[] = [
  {
    id: 'dawn',
    name: 'Dawn Bamboo',
    kanji: '竹露',
    bpm: 86,
    notes: [
      { beat: 2, lane: 0 }, { beat: 3, lane: 1 }, { beat: 4, lane: 2 }, { beat: 5, lane: 3 },
      { beat: 6, lane: 2 }, { beat: 7, lane: 1 }, { beat: 8, lane: 0 }, { beat: 9.5, lane: 2 },
      { beat: 10, lane: 3 }, { beat: 11, lane: 4 }, { beat: 12, lane: 3 }, { beat: 13, lane: 2 },
      { beat: 14, lane: 1 }, { beat: 15, lane: 0 }, { beat: 16, lane: 2 }, { beat: 17, lane: 4 },
      { beat: 18, lane: 3 }, { beat: 19, lane: 2 }, { beat: 20, lane: 1 }, { beat: 21, lane: 0 },
      { beat: 22, lane: 2 }, { beat: 23, lane: 3 }, { beat: 24, lane: 4 },
    ],
  },
  {
    id: 'moon',
    name: 'River Moon',
    kanji: '月波',
    bpm: 104,
    notes: [
      { beat: 2, lane: 2 }, { beat: 2.5, lane: 3 }, { beat: 3, lane: 4 }, { beat: 4, lane: 2 },
      { beat: 5, lane: 1 }, { beat: 5.5, lane: 0 }, { beat: 6, lane: 2 }, { beat: 7, lane: 3 },
      { beat: 8, lane: 4 }, { beat: 9, lane: 3 }, { beat: 9.5, lane: 2 }, { beat: 10, lane: 1 },
      { beat: 11, lane: 0 }, { beat: 12, lane: 1 }, { beat: 12.5, lane: 2 }, { beat: 13, lane: 3 },
      { beat: 14, lane: 4 }, { beat: 15, lane: 2 }, { beat: 15.5, lane: 4 }, { beat: 16, lane: 3 },
      { beat: 17, lane: 1 }, { beat: 18, lane: 2 }, { beat: 18.5, lane: 3 }, { beat: 19, lane: 4 },
      { beat: 20, lane: 2 }, { beat: 21, lane: 0 }, { beat: 22, lane: 4 },
    ],
  },
  {
    id: 'starlight',
    name: 'Starlight Festival',
    kanji: '星祭',
    bpm: 120,
    notes: [
      { beat: 2, lane: 0 }, { beat: 2.5, lane: 2 }, { beat: 3, lane: 4 }, { beat: 3.5, lane: 3 },
      { beat: 4, lane: 1 }, { beat: 4.5, lane: 2 }, { beat: 5, lane: 3 }, { beat: 6, lane: 4 },
      { beat: 6.5, lane: 2 }, { beat: 7, lane: 0 }, { beat: 7.5, lane: 1 }, { beat: 8, lane: 3 },
      { beat: 9, lane: 4 }, { beat: 9.5, lane: 3 }, { beat: 10, lane: 2 }, { beat: 10.5, lane: 1 },
      { beat: 11, lane: 0 }, { beat: 12, lane: 2 }, { beat: 12.5, lane: 4 }, { beat: 13, lane: 3 },
      { beat: 14, lane: 1 }, { beat: 14.5, lane: 2 }, { beat: 15, lane: 0 }, { beat: 16, lane: 4 },
      { beat: 16.5, lane: 3 }, { beat: 17, lane: 2 }, { beat: 17.5, lane: 4 }, { beat: 18, lane: 1 },
      { beat: 19, lane: 3 }, { beat: 20, lane: 0 }, { beat: 20.5, lane: 2 }, { beat: 21, lane: 4 },
    ],
  },
];

/**
 * Ethereal pentatonic rhythm & wind-chime mini-game.
 * Catch drifting firefly notes as they meet hanging glowing lanterns,
 * or relax in Zen Free Chime mode.
 */
export class StarChimesPage {
  private container: HTMLElement;
  private audio: AudioEngine;
  private canvas!: HTMLCanvasElement;
  private ctx!: CanvasRenderingContext2D;
  private rafId = 0;
  private active = false;
  private lastMs = 0;
  private elapsed = 0;

  private mode: 'menu' | 'playing' | 'free' | 'result' = 'menu';
  private song: ChimeSong = SONGS[0];
  private songTime = 0;
  private notes: FallingNote[] = [];
  private lanePulse = [0, 0, 0, 0, 0];
  private bursts: { x: number; y: number; r: number; alpha: number; color: string; label?: string }[] = [];
  private sparks: { x: number; y: number; vx: number; vy: number; age: number; life: number; color: string }[] = [];
  private score = 0;
  private combo = 0;
  private bestCombo = 0;
  private hits = 0;
  private misses = 0;

  private width = 1280;
  private height = 720;

  private keyHandler = (e: KeyboardEvent) => {
    if (!this.active || (this.mode !== 'playing' && this.mode !== 'free') || e.repeat) return;
    const upper = e.key.toUpperCase();
    const keyIdx = LANE_KEYS.indexOf(upper);
    const numIdx = ['1', '2', '3', '4', '5'].indexOf(e.key);
    const lane = keyIdx !== -1 ? keyIdx : numIdx;
    if (lane !== -1) {
      this.triggerLane(lane);
    }
  };

  constructor(container: HTMLElement, audio: AudioEngine) {
    this.container = container;
    this.audio = audio;
    this.mount();
  }

  public setActive(active: boolean): void {
    this.active = active;
    if (active) {
      this.resize();
      this.lastMs = performance.now();
      window.addEventListener('keydown', this.keyHandler);
      if (!this.rafId) this.rafId = requestAnimationFrame(this.loop);
    } else {
      window.removeEventListener('keydown', this.keyHandler);
      if (this.rafId) {
        cancelAnimationFrame(this.rafId);
        this.rafId = 0;
      }
    }
  }

  private mount(): void {
    const songCards = SONGS.map(
      (s) => `
        <button class="chime-song-btn" data-song="${s.id}">
          <span class="song-kanji glow-text">${s.kanji}</span>
          <span class="song-name">${s.name}</span>
          <span class="song-meta">${s.bpm} BPM · ${s.notes.length} notes</span>
        </button>
      `,
    ).join('');

    this.container.innerHTML = `
      <div class="chime-page">
        <canvas class="full-canvas" data-ref="chime-canvas"></canvas>

        <div class="wish-header-floating">
          <div class="page-title-block">
            <span class="page-kanji glow-text">音</span>
            <div>
              <h1 class="page-heading glow-text-soft">Star Chimes</h1>
              <p class="page-sub">Tap hanging lanterns or press <kbd>A</kbd> <kbd>S</kbd> <kbd>D</kbd> <kbd>F</kbd> <kbd>G</kbd> as fireflies align</p>
            </div>
          </div>
          <div class="chime-hud" data-ref="chime-hud" hidden>
            <div class="mini-stat"><small>SCORE</small><strong data-ref="c-score">0</strong></div>
            <div class="mini-stat"><small>COMBO</small><strong data-ref="c-combo">×0</strong></div>
            <button class="btn-ghost btn-sm" data-ref="c-exit">Songs</button>
          </div>
        </div>

        <div class="chime-menu-overlay" data-ref="chime-menu">
          <div class="glass-panel menu-card">
            <div class="eyebrow">PENTATONIC WIND CHIMES · 風鈴</div>
            <h2 class="modal-title glow-text-soft">Choose a Night Melody</h2>
            <p class="modal-sub">Catch descending fireflies on the hanging lanterns to weave starlight chords and earn Festival Petals.</p>
            <div class="song-grid">${songCards}</div>
            <div class="modal-actions" style="margin-top:16px">
              <button class="btn-secondary" data-ref="btn-free">🎐 Zen Free Chime</button>
            </div>
          </div>
        </div>

        <div class="chime-result-overlay" data-ref="chime-result" hidden>
          <div class="glass-panel menu-card">
            <div class="eyebrow">MELODY COMPLETE · 響</div>
            <h2 class="modal-title glow-text-soft" data-ref="r-title"></h2>
            <div class="stats-row">
              <div class="stat"><span class="stat-val" data-ref="r-score">0</span><span class="stat-lbl">Score</span></div>
              <div class="stat"><span class="stat-val" data-ref="r-combo">×0</span><span class="stat-lbl">Peak Combo</span></div>
              <div class="stat"><span class="stat-val" data-ref="r-acc">0%</span><span class="stat-lbl">Accuracy</span></div>
            </div>
            <div class="modal-actions">
              <button class="btn-primary" data-ref="r-replay">Play Again</button>
              <button class="btn-ghost" data-ref="r-menu">All Melodies</button>
            </div>
          </div>
        </div>
      </div>
    `;

    this.canvas = this.container.querySelector('[data-ref="chime-canvas"]')!;
    this.ctx = this.canvas.getContext('2d')!;
    this.resize();
    this.bindEvents();
  }

  private bindEvents(): void {
    window.addEventListener('resize', () => {
      if (this.active) this.resize();
    });

    this.container.querySelectorAll<HTMLButtonElement>('[data-song]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const song = SONGS.find((s) => s.id === btn.dataset.song) ?? SONGS[0];
        this.startSong(song);
      });
    });

    this.container.querySelector('[data-ref="btn-free"]')?.addEventListener('click', () => {
      this.audio.unlock();
      this.mode = 'free';
      this.score = 0;
      this.combo = 0;
      this.syncOverlays();
    });

    this.container.querySelector('[data-ref="c-exit"]')?.addEventListener('click', () => {
      this.mode = 'menu';
      this.syncOverlays();
    });

    this.container.querySelector('[data-ref="r-replay"]')?.addEventListener('click', () => {
      this.startSong(this.song);
    });

    this.container.querySelector('[data-ref="r-menu"]')?.addEventListener('click', () => {
      this.mode = 'menu';
      this.syncOverlays();
    });

    this.canvas.addEventListener('pointerdown', (e) => {
      this.audio.unlock();
      if (this.mode !== 'playing' && this.mode !== 'free') return;
      const rect = this.canvas.getBoundingClientRect();
      const px = e.clientX - rect.left;
      const laneIdx = Math.min(4, Math.max(0, Math.floor(((px - this.width * 0.14) / (this.width * 0.72)) * 5)));
      this.triggerLane(laneIdx);
    });
  }

  private startSong(song: ChimeSong): void {
    this.audio.unlock();
    this.song = song;
    this.songTime = 0;
    this.score = 0;
    this.combo = 0;
    this.bestCombo = 0;
    this.hits = 0;
    this.misses = 0;
    this.notes = song.notes.map((n) => ({
      lane: n.lane,
      targetTime: (n.beat * 60) / song.bpm,
      hit: false,
      missed: false,
    }));
    this.mode = 'playing';
    this.syncOverlays();
  }

  private triggerLane(lane: number): void {
    this.audio.unlock();
    this.lanePulse[lane] = 1;
    const x = this.laneX(lane);
    const y = this.hitLineY();

    if (this.mode === 'free') {
      this.audio.playChimeNote(lane + 2, 1.0);
      this.bursts.push({ x, y, r: 16, alpha: 0.9, color: LANE_COLORS[lane], label: LANE_LABELS[lane] });
      this.spawnSparks(x, y, LANE_COLORS[lane], 10);
      return;
    }

    // Find closest unhit note in this lane
    let best: FallingNote | null = null;
    let bestDelta = 999;
    for (const n of this.notes) {
      if (n.hit || n.missed || n.lane !== lane) continue;
      const d = Math.abs(n.targetTime - this.songTime);
      if (d < bestDelta) {
        bestDelta = d;
        best = n;
      }
    }

    if (best && bestDelta <= 0.34) {
      best.hit = true;
      this.hits++;
      this.combo++;
      if (this.combo > this.bestCombo) this.bestCombo = this.combo;
      const isPerfect = bestDelta <= 0.14;
      const pts = (isPerfect ? 120 : 80) + Math.min(80, this.combo * 4);
      this.score += pts;
      this.audio.playChimeNote(lane + 2, isPerfect ? 1.15 : 0.88);
      this.bursts.push({
        x,
        y,
        r: 18,
        alpha: 1,
        color: LANE_COLORS[lane],
        label: isPerfect ? '✦ Luminous' : 'Warm',
      });
      this.spawnSparks(x, y, LANE_COLORS[lane], isPerfect ? 18 : 10);
      this.updateHudText();
    } else {
      // Soft faint tap so free tapping still feels musical
      this.audio.playChimeNote(lane, 0.32);
      this.bursts.push({ x, y, r: 12, alpha: 0.45, color: 'rgba(255,255,255,0.4)' });
    }
  }

  private laneX(lane: number): number {
    return this.width * (0.2 + lane * 0.15);
  }

  private hitLineY(): number {
    return this.height * 0.72;
  }

  private spawnSparks(x: number, y: number, color: string, count: number): void {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 35 + Math.random() * 110;
      this.sparks.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 30, age: 0, life: 0.75, color });
    }
  }

  private syncOverlays(): void {
    const menu = this.container.querySelector<HTMLElement>('[data-ref="chime-menu"]')!;
    const hud = this.container.querySelector<HTMLElement>('[data-ref="chime-hud"]')!;
    const result = this.container.querySelector<HTMLElement>('[data-ref="chime-result"]')!;
    menu.hidden = this.mode !== 'menu';
    hud.hidden = this.mode !== 'playing' && this.mode !== 'free';
    result.hidden = this.mode !== 'result';
    this.updateHudText();
  }

  private updateHudText(): void {
    const sc = this.container.querySelector('[data-ref="c-score"]');
    const cb = this.container.querySelector('[data-ref="c-combo"]');
    if (sc) sc.textContent = this.mode === 'free' ? 'Free Play' : String(this.score);
    if (cb) cb.textContent = this.mode === 'free' ? '∞' : `×${this.combo}`;
  }

  private resize(): void {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.width = window.innerWidth;
    this.height = window.innerHeight;
    this.canvas.width = Math.round(this.width * dpr);
    this.canvas.height = Math.round(this.height * dpr);
    this.canvas.style.width = `${this.width}px`;
    this.canvas.style.height = `${this.height}px`;
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  private loop = (now: number): void => {
    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastMs) / 1000));
    this.lastMs = now;
    this.elapsed += dt;

    for (let i = 0; i < 5; i++) {
      this.lanePulse[i] = Math.max(0, this.lanePulse[i] - dt * 2.8);
    }

    if (this.mode === 'playing') {
      this.songTime += dt;
      let remaining = 0;
      for (const n of this.notes) {
        if (!n.hit && !n.missed) {
          remaining++;
          if (this.songTime - n.targetTime > 0.36) {
            n.missed = true;
            this.misses++;
            this.combo = 0;
            this.updateHudText();
          }
        }
      }
      if (remaining === 0 && this.songTime > 2) {
        festivalStore.recordChimeRun(this.score, this.bestCombo, true);
        this.audio.playStageClear();
        this.mode = 'result';
        const acc = this.notes.length > 0 ? Math.round((this.hits / this.notes.length) * 100) : 100;
        const tEl = this.container.querySelector('[data-ref="r-title"]');
        const sEl = this.container.querySelector('[data-ref="r-score"]');
        const cEl = this.container.querySelector('[data-ref="r-combo"]');
        const aEl = this.container.querySelector('[data-ref="r-acc"]');
        if (tEl) tEl.textContent = this.song.name;
        if (sEl) sEl.textContent = String(this.score);
        if (cEl) cEl.textContent = `×${this.bestCombo}`;
        if (aEl) aEl.textContent = `${acc}%`;
        this.syncOverlays();
      }
    }

    for (let i = this.bursts.length - 1; i >= 0; i--) {
      const b = this.bursts[i];
      b.r += 110 * dt;
      b.alpha -= 1.4 * dt;
      if (b.alpha <= 0) this.bursts.splice(i, 1);
    }

    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const s = this.sparks[i];
      s.age += dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      if (s.age >= s.life) this.sparks.splice(i, 1);
    }

    this.render();
    this.rafId = requestAnimationFrame(this.loop);
  };

  private render(): void {
    const ctx = this.ctx;
    const w = this.width;
    const h = this.height;
    const hitY = this.hitLineY();

    // Backdrop gradient
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#070b1f');
    bg.addColorStop(0.55, '#132445');
    bg.addColorStop(1, '#091529');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Overhead delicate bamboo branch curve
    ctx.strokeStyle = 'rgba(22, 42, 66, 0.9)';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(0, h * 0.12);
    ctx.quadraticCurveTo(w * 0.5, h * 0.08, w, h * 0.16);
    ctx.stroke();

    // Glowing lanes & hanging wind chime lanterns
    for (let lane = 0; lane < 5; lane++) {
      const x = this.laneX(lane);
      const color = LANE_COLORS[lane];
      const pulse = this.lanePulse[lane];

      // Subtle vertical silk string
      ctx.strokeStyle = `rgba(255, 240, 210, ${0.12 + pulse * 0.35})`;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(x, h * 0.1);
      ctx.lineTo(x, hitY);
      ctx.stroke();

      // Target Halo Ring
      ctx.save();
      const grad = ctx.createRadialGradient(x, hitY, 6, x, hitY, 54 + pulse * 26);
      grad.addColorStop(0, `${color}${pulse > 0.1 ? '88' : '33'}`);
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(x, hitY, 54 + pulse * 26, 0, Math.PI * 2);
      ctx.fill();

      // Chime bell lantern orb
      ctx.strokeStyle = color;
      ctx.lineWidth = 2 + pulse * 2.5;
      ctx.beginPath();
      ctx.arc(x, hitY, 26 + pulse * 6, 0, Math.PI * 2);
      ctx.stroke();

      // Key & pitch glyph
      ctx.fillStyle = '#fff6e0';
      ctx.font = '700 13px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(LANE_KEYS[lane], x, hitY + 5);
      ctx.font = '500 10px "Plus Jakarta Sans", sans-serif';
      ctx.fillStyle = `${color}`;
      ctx.fillText(LANE_LABELS[lane], x, hitY + 46);
      ctx.restore();
    }

    // Descending glowing firefly notes
    if (this.mode === 'playing') {
      const leadTime = 2.0; // seconds from top to hit line
      for (const n of this.notes) {
        if (n.hit || n.missed) continue;
        const dt = n.targetTime - this.songTime;
        if (dt > leadTime || dt < -0.4) continue;
        const progress = 1 - dt / leadTime;
        const x = this.laneX(n.lane);
        const y = h * 0.12 + progress * (hitY - h * 0.12);
        const color = LANE_COLORS[n.lane];

        ctx.save();
        ctx.globalCompositeOperation = 'screen';
        const g = ctx.createRadialGradient(x, y, 2, x, y, 36);
        g.addColorStop(0, '#fff9e6');
        g.addColorStop(0.45, color);
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(x, y, 36, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(x, y, 8, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    // Ripples & rating callouts
    for (const b of this.bursts) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, b.alpha);
      ctx.strokeStyle = b.color;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
      ctx.stroke();
      if (b.label) {
        ctx.fillStyle = '#fff5d8';
        ctx.font = 'italic 600 17px "Cormorant Garamond", Georgia, serif';
        ctx.textAlign = 'center';
        ctx.fillText(b.label, b.x, b.y - 36 - (1 - b.alpha) * 26);
      }
      ctx.restore();
    }

    for (const s of this.sparks) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, 1 - s.age / s.life);
      ctx.fillStyle = s.color;
      ctx.beginPath();
      ctx.arc(s.x, s.y, 2.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Gentle mirrored water floor line
    const poolY = h * 0.84;
    const poolGrad = ctx.createLinearGradient(0, poolY, 0, h);
    poolGrad.addColorStop(0, 'rgba(18, 42, 74, 0.5)');
    poolGrad.addColorStop(1, 'rgba(4, 10, 22, 0.92)');
    ctx.fillStyle = poolGrad;
    ctx.fillRect(0, poolY, w, h - poolY);
    ctx.strokeStyle = 'rgba(255, 228, 172, 0.14)';
    ctx.beginPath();
    ctx.moveTo(0, poolY);
    ctx.lineTo(w, poolY);
    ctx.stroke();
    void this.elapsed;
  }
}
