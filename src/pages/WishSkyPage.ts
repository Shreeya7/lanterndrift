import type { AudioEngine } from '../audio/AudioEngine';
import { festivalStore, type CharacterArchetype, type LanternTheme, type SavedWish } from '../core/store';

interface RisingWish {
  wish: SavedWish;
  x: number;
  y: number;
  targetY: number;
  vy: number;
  alpha: number;
  age: number;
}

interface WishSpark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  age: number;
  life: number;
  color: string;
}

const THEME_COLORS: Record<LanternTheme, { label: string; glow: string; body: string; core: string; outer: string }> = {
  wish: { label: 'Golden Wish', glow: '255, 198, 92', body: '#ffbe55', core: '#fff7d4', outer: '#cc7420' },
  elder: { label: 'Crimson Hearth', glow: '245, 98, 72', body: '#f06e4d', core: '#ffe8bd', outer: '#a82c24' },
  lotus: { label: 'Jade Lotus', glow: '94, 230, 197', body: '#4ed9b8', core: '#e9fff8', outer: '#177566' },
  sakura: { label: 'Sakura Dusk', glow: '255, 168, 206', body: '#ff9ec7', core: '#fff0f7', outer: '#b84c7c' },
};

const CHARACTERS: { id: CharacterArchetype; name: string; emoji: string; robe: string; accent: string }[] = [
  { id: 'traveler', name: 'Traveler', emoji: '🧑‍🎨', robe: '#1c2b48', accent: '#f7d996' },
  { id: 'kitsune', name: 'Fox Spirit', emoji: '🦊', robe: '#3d1e2b', accent: '#ff9a73' },
  { id: 'crane', name: 'Crane Maiden', emoji: '🦢', robe: '#18373d', accent: '#8df5dc' },
  { id: 'cat', name: 'Shrine Cat', emoji: '🐈', robe: '#2e2242', accent: '#ffc4df' },
];

const POETIC_WISHES = [
  'May every quiet effort bloom under gentle moonlight.',
  'Let warmth find the friends I miss tonight.',
  'Courage to follow my brightest sky lantern.',
  'Soft mornings, peaceful thoughts, and open horizons.',
  'May laughter echo like chimes across still water.',
  'Gratitude for every spark that guided me here.',
];

/**
 * Interactive twilight courtyard & sky ceremony page where players move a
 * festival character, drag a glowing taper candle to ignite paper lanterns,
 * write glowing wishes, and float them persistently into the starry sky.
 */
export class WishSkyPage {
  private container: HTMLElement;
  private audio: AudioEngine;
  private canvas!: HTMLCanvasElement;
  private ctx!: CanvasRenderingContext2D;
  private rafId = 0;
  private active = false;
  private lastMs = 0;
  private elapsed = 0;

  private charX = 0.34; // normalized along pier
  private charDragging = false;
  private candleX = 0.42;
  private candleY = 0.6;
  private candleDragging = false;
  private lanternX = 0.56;
  private lanternY = 0.58;
  private lanternDragging = false;
  private lanternLit = false;
  private lanternIgniteFlash = 0;
  private selectedTheme: LanternTheme = 'wish';
  private wishText = 'May gentle light guide our path tonight.';
  private authorText = '';

  private rising: RisingWish[] = [];
  private sparks: WishSpark[] = [];
  private inspectedWish: SavedWish | null = null;
  private stars: { x: number; y: number; r: number; sp: number; ph: number }[] = [];
  private fireflies: { x: number; y: number; sp: number; ph: number; r: number }[] = [];

  private width = 1280;
  private height = 720;

  constructor(container: HTMLElement, audio: AudioEngine) {
    this.container = container;
    this.audio = audio;
    for (let i = 0; i < 110; i++) {
      this.stars.push({
        x: Math.random(),
        y: Math.random() * 0.64,
        r: 0.6 + Math.random() * 1.7,
        sp: 0.8 + Math.random() * 2.2,
        ph: Math.random() * Math.PI * 2,
      });
    }
    for (let i = 0; i < 24; i++) {
      this.fireflies.push({
        x: Math.random(),
        y: 0.38 + Math.random() * 0.55,
        sp: 0.4 + Math.random() * 0.8,
        ph: Math.random() * Math.PI * 2,
        r: 1.5 + Math.random() * 2.2,
      });
    }
    this.mount();
  }

  public setActive(active: boolean): void {
    this.active = active;
    if (active) {
      this.resize();
      this.lastMs = performance.now();
      this.syncWishBadge();
      if (!this.rafId) this.rafId = requestAnimationFrame(this.loop);
    } else if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = 0;
    }
  }

  private pierY(): number {
    // Keep the wooden pier, character, candle & waiting lantern clearly above the composer card
    const composerReserve = this.width < 740 ? 252 : 218;
    return Math.max(this.height * 0.52, Math.min(this.height * 0.67, this.height - composerReserve));
  }

  private restPositions(): void {
    const pNorm = this.pierY() / Math.max(1, this.height);
    if (!this.candleDragging) {
      this.candleX = Math.min(0.92, this.charX + 0.07);
      this.candleY = pNorm - 0.045;
    }
    if (!this.lanternDragging) {
      this.lanternX = 0.56;
      this.lanternY = pNorm - 0.065;
    }
  }

  private mount(): void {
    const store = festivalStore.get();
    const charButtons = CHARACTERS.map(
      (c) => `
        <button class="pill-chip ${c.id === store.selectedCharacter ? 'is-active' : ''}" data-char="${c.id}" title="Switch character">
          <span>${c.emoji}</span> ${c.name}
        </button>
      `,
    ).join('');

    const themeButtons = (Object.keys(THEME_COLORS) as LanternTheme[])
      .map(
        (key) => `
          <button class="swatch-btn ${key === this.selectedTheme ? 'is-active' : ''}" data-theme="${key}" title="${THEME_COLORS[key].label}">
            <span class="swatch-dot" style="background:${THEME_COLORS[key].body}; box-shadow:0 0 12px rgba(${THEME_COLORS[key].glow},0.8)"></span>
            ${THEME_COLORS[key].label.split(' ')[0]}
          </button>
        `,
      )
      .join('');

    this.container.innerHTML = `
      <div class="wish-page">
        <canvas class="full-canvas" data-ref="wish-canvas"></canvas>

        <div class="wish-header-floating">
          <div class="page-title-block">
            <span class="page-kanji glow-text">願</span>
            <div>
              <h1 class="page-heading glow-text-soft">Sky Wish Ceremony</h1>
              <p class="page-sub">Drag your character or taper candle over the lantern to light it · Release wishes into the stars</p>
            </div>
          </div>
          <div class="wish-counter-pill" data-ref="wish-count"></div>
        </div>

        <div class="wish-inspect-card" data-ref="inspect-card" hidden>
          <button class="close-x" data-ref="inspect-close">×</button>
          <div class="inspect-label">Floating Wish</div>
          <p class="inspect-text glow-text-soft" data-ref="inspect-text"></p>
          <div class="inspect-meta" data-ref="inspect-meta"></div>
        </div>

        <div class="wish-composer glass-panel">
          <div class="composer-row">
            <span class="mini-label">CHARACTER</span>
            <div class="chip-scroll">${charButtons}</div>
          </div>

          <div class="composer-row">
            <span class="mini-label">LANTERN</span>
            <div class="chip-scroll">${themeButtons}</div>
          </div>

          <div class="wish-input-wrap">
            <input
              type="text"
              maxlength="88"
              data-ref="wish-input"
              class="wish-input glow-input"
              placeholder="Write your glowing wish…"
              value="${this.wishText}"
            />
            <button class="btn-soft-icon" data-ref="random-wish" title="Poetic wish prompt">✦</button>
          </div>

          <div class="composer-bottom">
            <input
              type="text"
              maxlength="20"
              data-ref="author-input"
              class="author-input"
              placeholder="Your name (optional)"
              value="${this.authorText}"
            />
            <div class="composer-actions">
              <button class="btn-secondary btn-sm" data-ref="btn-light">🔥 Light Lantern</button>
              <button class="btn-primary btn-sm" data-ref="btn-release">Release to Sky ↑</button>
            </div>
          </div>
        </div>
      </div>
    `;

    this.canvas = this.container.querySelector('[data-ref="wish-canvas"]')!;
    this.ctx = this.canvas.getContext('2d')!;
    this.resize();
    this.bindEvents();
    this.syncWishBadge();
  }

  private bindEvents(): void {
    window.addEventListener('resize', () => {
      if (this.active) this.resize();
    });

    this.container.querySelectorAll<HTMLButtonElement>('[data-char]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.char as CharacterArchetype;
        festivalStore.update((s) => {
          s.selectedCharacter = id;
        });
        this.container.querySelectorAll('[data-char]').forEach((b) => b.classList.remove('is-active'));
        btn.classList.add('is-active');
        this.audio.unlock();
        this.audio.playChimeNote(3, 0.7);
      });
    });

    this.container.querySelectorAll<HTMLButtonElement>('[data-theme]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.selectedTheme = btn.dataset.theme as LanternTheme;
        this.container.querySelectorAll('[data-theme]').forEach((b) => b.classList.remove('is-active'));
        btn.classList.add('is-active');
        this.audio.unlock();
        this.audio.playChimeNote(4, 0.65);
      });
    });

    const wishInput = this.container.querySelector<HTMLInputElement>('[data-ref="wish-input"]')!;
    wishInput.addEventListener('input', () => {
      this.wishText = wishInput.value;
    });

    const authorInput = this.container.querySelector<HTMLInputElement>('[data-ref="author-input"]')!;
    authorInput.addEventListener('input', () => {
      this.authorText = authorInput.value;
    });

    this.container.querySelector('[data-ref="random-wish"]')?.addEventListener('click', () => {
      const next = POETIC_WISHES[Math.floor(Math.random() * POETIC_WISHES.length)];
      this.wishText = next;
      wishInput.value = next;
      this.audio.unlock();
      this.audio.playChimeNote(6, 0.75);
    });

    this.container.querySelector('[data-ref="btn-light"]')?.addEventListener('click', () => {
      this.audio.unlock();
      this.igniteLantern();
    });

    this.container.querySelector('[data-ref="btn-release"]')?.addEventListener('click', () => {
      this.audio.unlock();
      this.releaseWish();
    });

    this.container.querySelector('[data-ref="inspect-close"]')?.addEventListener('click', () => {
      this.inspectedWish = null;
      this.updateInspectCard();
    });

    // Canvas direct pointer dragging for character, candle, lantern, and clicking sky wishes
    this.canvas.addEventListener('pointerdown', (e) => {
      this.audio.unlock();
      const rect = this.canvas.getBoundingClientRect();
      const nx = (e.clientX - rect.left) / rect.width;
      const ny = (e.clientY - rect.top) / rect.height;

      // Check clicking a floating wish lantern in the sky
      const hitWish = this.findSkyWishAt(nx * this.width, ny * this.height);
      if (hitWish) {
        this.inspectedWish = hitWish;
        this.updateInspectCard();
        this.audio.playChimeNote(5 + Math.floor(Math.random() * 4), 0.8);
        this.spawnBurst(hitWish.skyX * this.width, hitWish.skyY * this.height, THEME_COLORS[hitWish.theme].body, 10);
        return;
      }

      // Check dragging taper candle
      if (Math.hypot((nx - this.candleX) * this.width, (ny - this.candleY) * this.height) < 42) {
        this.candleDragging = true;
        this.canvas.setPointerCapture(e.pointerId);
        return;
      }

      // Check dragging waiting paper lantern
      if (Math.hypot((nx - this.lanternX) * this.width, (ny - this.lanternY) * this.height) < 58) {
        this.lanternDragging = true;
        this.canvas.setPointerCapture(e.pointerId);
        return;
      }

      // Check dragging character silhouette
      const pNorm = this.pierY() / Math.max(1, this.height);
      if (Math.hypot((nx - this.charX) * this.width, (ny - (pNorm - 0.06)) * this.height) < 62) {
        this.charDragging = true;
        this.canvas.setPointerCapture(e.pointerId);
        return;
      }

      // Clicking elsewhere gently walks character there & drops sparkle
      if (ny > pNorm - 0.16 && ny < pNorm + 0.08) {
        this.charX = Math.max(0.1, Math.min(0.88, nx));
        this.candleX = Math.min(0.92, this.charX + 0.07);
        this.candleY = pNorm - 0.045;
        this.spawnBurst(nx * this.width, ny * this.height, '#ffe6a3', 6);
      }
    });

    this.canvas.addEventListener('pointermove', (e) => {
      const rect = this.canvas.getBoundingClientRect();
      const nx = Math.max(0.06, Math.min(0.94, (e.clientX - rect.left) / rect.width));
      const ny = Math.max(0.1, Math.min(0.88, (e.clientY - rect.top) / rect.height));

      if (this.candleDragging) {
        this.candleX = nx;
        this.candleY = ny;
        if (!this.lanternLit && Math.hypot((this.candleX - this.lanternX) * this.width, (this.candleY - this.lanternY) * this.height) < 56) {
          this.igniteLantern();
        }
      } else if (this.lanternDragging) {
        this.lanternX = nx;
        this.lanternY = ny;
        if (this.lanternLit && this.lanternY < 0.48) {
          this.lanternDragging = false;
          this.releaseWish();
        }
      } else if (this.charDragging) {
        const pNorm = this.pierY() / Math.max(1, this.height);
        this.charX = Math.max(0.08, Math.min(0.9, nx));
        this.candleX = Math.min(0.93, this.charX + 0.07);
        this.candleY = pNorm - 0.045;
      }
    });

    const endDrag = () => {
      this.charDragging = false;
      this.candleDragging = false;
      if (this.lanternDragging) {
        this.lanternDragging = false;
        // Ease gently back to resting spot on pier
        this.restPositions();
      }
    };
    this.canvas.addEventListener('pointerup', endDrag);
    this.canvas.addEventListener('pointercancel', endDrag);
  }

  private igniteLantern(): void {
    if (this.lanternLit) return;
    this.lanternLit = true;
    this.lanternIgniteFlash = 1;
    this.audio.playCandleIgnite();
    this.spawnBurst(this.lanternX * this.width, this.lanternY * this.height, THEME_COLORS[this.selectedTheme].core, 22);
  }

  private releaseWish(): void {
    if (!this.lanternLit) {
      this.igniteLantern();
    }
    const cleanText = this.wishText.trim() || 'May gentle light meet every wandering heart.';
    const cleanAuthor = this.authorText.trim() || 'Anonymous';
    const newWish: SavedWish = {
      id: `wish-${Date.now()}-${Math.floor(Math.random() * 999)}`,
      text: cleanText,
      author: cleanAuthor,
      theme: this.selectedTheme,
      createdAt: Date.now(),
      skyX: Math.max(0.1, Math.min(0.9, this.lanternX + (Math.random() - 0.5) * 0.14)),
      skyY: 0.12 + Math.random() * 0.34,
      scale: 0.85 + Math.random() * 0.25,
      swaySeed: Math.random() * Math.PI * 2,
    };

    festivalStore.addWish(newWish);
    this.rising.push({
      wish: newWish,
      x: this.lanternX,
      y: this.lanternY,
      targetY: newWish.skyY,
      vy: 0.16,
      alpha: 1,
      age: 0,
    });

    this.audio.playWishRelease();
    this.spawnBurst(this.lanternX * this.width, this.lanternY * this.height, THEME_COLORS[this.selectedTheme].body, 30);

    // Prepare next unlit paper lantern on the pier
    this.lanternLit = false;
    this.restPositions();
    this.inspectedWish = newWish;
    this.updateInspectCard();
    this.syncWishBadge();
  }

  private findSkyWishAt(px: number, py: number): SavedWish | null {
    const wishes = festivalStore.get().wishes;
    for (const w of wishes) {
      const wx = w.skyX * this.width + Math.sin(this.elapsed * 0.8 + w.swaySeed) * 14;
      const wy = w.skyY * this.height + Math.cos(this.elapsed * 1.1 + w.swaySeed) * 8;
      if (Math.hypot(px - wx, py - wy) < 34) {
        return w;
      }
    }
    return null;
  }

  private updateInspectCard(): void {
    const card = this.container.querySelector<HTMLElement>('[data-ref="inspect-card"]');
    const textEl = this.container.querySelector<HTMLElement>('[data-ref="inspect-text"]');
    const metaEl = this.container.querySelector<HTMLElement>('[data-ref="inspect-meta"]');
    if (!card || !textEl || !metaEl) return;
    if (!this.inspectedWish) {
      card.hidden = true;
      return;
    }
    card.hidden = false;
    textEl.textContent = `“${this.inspectedWish.text}”`;
    metaEl.textContent = `— ${this.inspectedWish.author} · ${THEME_COLORS[this.inspectedWish.theme].label}`;
  }

  private syncWishBadge(): void {
    const el = this.container.querySelector<HTMLElement>('[data-ref="wish-count"]');
    if (el) {
      const count = festivalStore.get().wishes.length;
      el.textContent = `✦ ${count} Wishes Floating Overhead`;
    }
  }

  private spawnBurst(x: number, y: number, color: string, count: number): void {
    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / count + Math.random() * 0.4;
      const speed = 28 + Math.random() * 92;
      this.sparks.push({
        x,
        y,
        vx: Math.cos(ang) * speed,
        vy: Math.sin(ang) * speed - 35,
        size: 1.6 + Math.random() * 3,
        age: 0,
        life: 0.75 + Math.random() * 0.85,
        color: i % 3 === 0 ? '#fff7d6' : color,
      });
    }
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
    this.restPositions();
  }

  private loop = (now: number): void => {
    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastMs) / 1000));
    this.lastMs = now;
    this.elapsed += dt;
    this.lanternIgniteFlash = Math.max(0, this.lanternIgniteFlash - dt * 1.8);

    // Update rising lanterns
    for (let i = this.rising.length - 1; i >= 0; i--) {
      const r = this.rising[i];
      r.age += dt;
      r.y -= r.vy * dt;
      r.x += Math.sin(r.age * 2 + r.wish.swaySeed) * 0.015 * dt;
      if (Math.random() < 0.45) {
        this.sparks.push({
          x: r.x * this.width + (Math.random() - 0.5) * 10,
          y: r.y * this.height + 16,
          vx: (Math.random() - 0.5) * 18,
          vy: 14 + Math.random() * 20,
          size: 1.5 + Math.random() * 2,
          age: 0,
          life: 0.7,
          color: THEME_COLORS[r.wish.theme].core,
        });
      }
      if (r.y <= r.targetY) {
        this.rising.splice(i, 1);
      }
    }

    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const s = this.sparks[i];
      s.age += dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.vy -= 10 * dt;
      if (s.age >= s.life) this.sparks.splice(i, 1);
    }

    this.render();
    this.rafId = requestAnimationFrame(this.loop);
  };

  private render(): void {
    const ctx = this.ctx;
    const w = this.width;
    const h = this.height;
    const t = this.elapsed;

    // 1. Ethereal twilight indigo-rose sky gradient
    const sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#050918');
    sky.addColorStop(0.36, '#131d3d');
    sky.addColorStop(0.62, '#282346');
    sky.addColorStop(0.75, '#0b192c');
    sky.addColorStop(1, '#060c18');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);

    // 2. Twinkling stars
    for (const s of this.stars) {
      const a = 0.25 + 0.65 * (0.5 + 0.5 * Math.sin(t * s.sp + s.ph));
      ctx.fillStyle = `rgba(245, 240, 255, ${a})`;
      ctx.beginPath();
      ctx.arc(s.x * w, s.y * h, s.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // 3. Soft crescent/full moon halo
    const mx = w * 0.78;
    const my = h * 0.19;
    const mh = ctx.createRadialGradient(mx, my, 12, mx, my, 190);
    mh.addColorStop(0, 'rgba(255, 236, 192, 0.36)');
    mh.addColorStop(0.45, 'rgba(222, 185, 245, 0.08)');
    mh.addColorStop(1, 'rgba(255, 224, 160, 0)');
    ctx.fillStyle = mh;
    ctx.beginPath();
    ctx.arc(mx, my, 190, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff0cc';
    ctx.beginPath();
    ctx.arc(mx, my, 32, 0, Math.PI * 2);
    ctx.fill();

    // 4. Distant misty mountains
    ctx.fillStyle = 'rgba(13, 18, 38, 0.78)';
    ctx.beginPath();
    ctx.moveTo(0, h * 0.65);
    ctx.quadraticCurveTo(w * 0.2, h * 0.5, w * 0.42, h * 0.62);
    ctx.quadraticCurveTo(w * 0.68, h * 0.47, w * 0.88, h * 0.58);
    ctx.lineTo(w, h * 0.55);
    ctx.lineTo(w, h * 0.72);
    ctx.lineTo(0, h * 0.72);
    ctx.closePath();
    ctx.fill();

    // 5. Saved Floating Sky Wish Lanterns
    const risingIds = new Set(this.rising.map((r) => r.wish.id));
    for (const wish of festivalStore.get().wishes) {
      if (risingIds.has(wish.id)) continue;
      const wx = wish.skyX * w + Math.sin(t * 0.8 + wish.swaySeed) * 14;
      const wy = wish.skyY * h + Math.cos(t * 1.1 + wish.swaySeed) * 8;
      this.drawSkyLantern(ctx, wx, wy, wish.theme, wish.scale * 0.86, true, t + wish.swaySeed);
    }

    // 6. Currently rising lantern(s) with glowing trailing wish text
    for (const r of this.rising) {
      const rx = r.x * w;
      const ry = r.y * h;
      this.drawSkyLantern(ctx, rx, ry, r.wish.theme, 1.15, true, t * 2);
      ctx.save();
      ctx.font = 'italic 500 18px "Cormorant Garamond", Georgia, serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#fff3cf';
      ctx.shadowColor = `rgba(${THEME_COLORS[r.wish.theme].glow}, 0.9)`;
      ctx.shadowBlur = 16;
      const label = r.wish.text.length > 36 ? `${r.wish.text.slice(0, 35)}…` : r.wish.text;
      ctx.fillText(label, rx, ry - 44);
      ctx.restore();
    }

    // 7. Mirror Lake water band & pier reflection
    const pierY = this.pierY();
    const waterY = Math.max(h * 0.5, pierY - 46);
    const wGrad = ctx.createLinearGradient(0, waterY, 0, h);
    wGrad.addColorStop(0, '#0e1d36');
    wGrad.addColorStop(1, '#050b16');
    ctx.fillStyle = wGrad;
    ctx.fillRect(0, waterY, w, h - waterY);

    // Subtle moonlight shimmer
    for (let i = 0; i < 12; i++) {
      const sy = waterY + 12 + i * 16;
      ctx.fillStyle = `rgba(255, 232, 180, ${0.06 - i * 0.004})`;
      ctx.beginPath();
      ctx.ellipse(mx + Math.sin(t + i) * 14, sy, 32 + i * 9, 2.6, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Wooden Festival Pier
    ctx.fillStyle = '#1b131b';
    ctx.fillRect(0, pierY, w, 16);
    ctx.fillStyle = 'rgba(255, 212, 152, 0.14)';
    ctx.fillRect(0, pierY, w, 2);
    for (let x = 40; x < w; x += 110) {
      ctx.fillStyle = '#130e15';
      ctx.fillRect(x, pierY + 16, 12, h - pierY);
    }

    // 8. Drifting ambient fireflies
    for (const f of this.fireflies) {
      const fx = ((f.x * w + Math.sin(t * f.sp + f.ph) * 45) + w) % w;
      const fy = f.y * h + Math.cos(t * f.sp * 1.2 + f.ph) * 24;
      const alpha = 0.25 + 0.65 * (0.5 + 0.5 * Math.sin(t * 3.1 + f.ph));
      ctx.fillStyle = `rgba(255, 235, 160, ${alpha})`;
      ctx.beginPath();
      ctx.arc(fx, fy, f.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // 9. Interactive Character Silhouette on the pier
    this.drawCharacter(ctx, this.charX * w, pierY, t);

    // 10. Interactive waiting paper lantern (ready to be lit & dragged up!)
    const lx = this.lanternX * w;
    const ly = this.lanternY * h + (this.lanternLit ? Math.sin(t * 3.2) * 8 - 10 : Math.sin(t * 1.6) * 2);
    this.drawSkyLantern(ctx, lx, ly, this.selectedTheme, this.lanternLit ? 1.38 : 1.22, this.lanternLit, t);

    // Live glowing wish preview above the lit lantern
    if (this.lanternLit && this.wishText.trim()) {
      ctx.save();
      ctx.font = 'italic 500 17px "Cormorant Garamond", Georgia, serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#fff5d8';
      ctx.shadowColor = `rgba(${THEME_COLORS[this.selectedTheme].glow}, 0.95)`;
      ctx.shadowBlur = 18;
      const preview = this.wishText.length > 42 ? `${this.wishText.slice(0, 41)}…` : this.wishText;
      ctx.fillText(`“${preview}”`, lx, ly - 56);
      ctx.font = '600 10px "Plus Jakarta Sans", sans-serif';
      ctx.fillStyle = 'rgba(255, 236, 188, 0.85)';
      ctx.fillText('DRAG UP OR CLICK RELEASE ↑', lx, ly - 38);
      ctx.restore();
    } else if (!this.lanternLit) {
      ctx.save();
      ctx.font = '600 10px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(255, 224, 152, 0.8)';
      ctx.fillText('BRING CANDLE HERE TO LIGHT', lx, ly - 44);
      ctx.restore();
    }

    // 11. Draggable Taper Candle
    const cx = this.candleX * w;
    const cy = this.candleY * h;
    ctx.save();
    ctx.translate(cx, cy);
    // Flame aura
    const cg = ctx.createRadialGradient(0, -14, 1, 0, -14, 38);
    cg.addColorStop(0, 'rgba(255, 238, 178, 0.92)');
    cg.addColorStop(0.4, 'rgba(255, 165, 65, 0.35)');
    cg.addColorStop(1, 'rgba(255, 165, 65, 0)');
    ctx.fillStyle = cg;
    ctx.beginPath();
    ctx.arc(0, -14, 38, 0, Math.PI * 2);
    ctx.fill();
    // Wooden handle & wick
    ctx.fillStyle = '#5c3420';
    ctx.fillRect(-3, -6, 6, 28);
    // Flickering teardrop flame
    const fy = Math.sin(t * 14) * 1.4;
    ctx.fillStyle = '#fff9df';
    ctx.beginPath();
    ctx.ellipse(0, -14 + fy, 4.5, 8.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // 12. Flash ring when candle ignites lantern
    if (this.lanternIgniteFlash > 0) {
      ctx.save();
      ctx.strokeStyle = `rgba(255, 236, 176, ${this.lanternIgniteFlash * 0.85})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(lx, ly, 36 + (1 - this.lanternIgniteFlash) * 110, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // 13. Spark particles
    for (const s of this.sparks) {
      const a = Math.max(0, 1 - s.age / s.life);
      ctx.save();
      ctx.globalAlpha = a;
      ctx.globalCompositeOperation = 'screen';
      ctx.fillStyle = s.color;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.size, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  private drawSkyLantern(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    theme: LanternTheme,
    scale: number,
    lit: boolean,
    t: number,
  ): void {
    const pal = THEME_COLORS[theme];
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);

    if (lit) {
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      const pulse = 0.92 + Math.sin(t * 5) * 0.08;
      const g = ctx.createRadialGradient(0, 0, 4, 0, 0, 62 * pulse);
      g.addColorStop(0, `rgba(${pal.glow}, 0.56)`);
      g.addColorStop(0.45, `rgba(${pal.glow}, 0.16)`);
      g.addColorStop(1, `rgba(${pal.glow}, 0)`);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, 62 * pulse, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Paper lantern trapezoid silhouette
    const bodyGrad = ctx.createRadialGradient(0, 4, 2, 0, 0, 26);
    if (lit) {
      bodyGrad.addColorStop(0, pal.core);
      bodyGrad.addColorStop(0.62, pal.body);
      bodyGrad.addColorStop(1, pal.outer);
    } else {
      bodyGrad.addColorStop(0, '#6a6578');
      bodyGrad.addColorStop(1, '#312f42');
    }
    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    ctx.moveTo(-14, -22);
    ctx.quadraticCurveTo(-22, -2, -13, 18);
    ctx.lineTo(13, 18);
    ctx.quadraticCurveTo(22, -2, 14, -22);
    ctx.closePath();
    ctx.fill();

    // Rib lines & base ring
    ctx.strokeStyle = lit ? 'rgba(110, 45, 22, 0.28)' : 'rgba(20, 20, 35, 0.35)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(-6, -21);
    ctx.quadraticCurveTo(-9, -2, -5, 17);
    ctx.moveTo(6, -21);
    ctx.quadraticCurveTo(9, -2, 5, 17);
    ctx.stroke();

    ctx.fillStyle = '#2d1c16';
    ctx.fillRect(-13, 17, 26, 4);

    if (lit) {
      ctx.fillStyle = '#fff9df';
      ctx.beginPath();
      ctx.arc(0, 9, 4.4, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  private drawCharacter(ctx: CanvasRenderingContext2D, x: number, pierY: number, t: number): void {
    const id = festivalStore.get().selectedCharacter;
    const cfg = CHARACTERS.find((c) => c.id === id) ?? CHARACTERS[0];
    const bob = Math.sin(t * 2.1) * 2.5;

    ctx.save();
    ctx.translate(x, pierY + bob);

    // Warm rim glow behind character
    const aura = ctx.createRadialGradient(0, -48, 8, 0, -48, 56);
    aura.addColorStop(0, `${cfg.accent}44`);
    aura.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(0, -48, 56, 0, Math.PI * 2);
    ctx.fill();

    if (id === 'cat') {
      // Cute sitting Shrine Cat silhouette with glowing lantern collar
      ctx.fillStyle = cfg.robe;
      ctx.beginPath();
      ctx.ellipse(0, -24, 18, 24, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(0, -52, 15, 0, Math.PI * 2);
      ctx.fill();
      // Ears
      ctx.beginPath();
      ctx.moveTo(-12, -62);
      ctx.lineTo(-14, -76);
      ctx.lineTo(-2, -65);
      ctx.moveTo(12, -62);
      ctx.lineTo(14, -76);
      ctx.lineTo(2, -65);
      ctx.fill();
      // Swishing tail
      ctx.strokeStyle = cfg.robe;
      ctx.lineWidth = 6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-14, -8);
      ctx.quadraticCurveTo(-36, -18, -30 + Math.sin(t * 3) * 8, -38);
      ctx.stroke();
      // Glowing bell & eyes
      ctx.fillStyle = cfg.accent;
      ctx.beginPath();
      ctx.arc(0, -37, 4, 0, Math.PI * 2);
      ctx.arc(-5, -53, 2, 0, Math.PI * 2);
      ctx.arc(5, -53, 2, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Stylized kimono / cloak silhouette
      ctx.fillStyle = cfg.robe;
      ctx.beginPath();
      ctx.moveTo(-22, 0);
      ctx.quadraticCurveTo(-18, -42, -11, -64);
      ctx.lineTo(11, -64);
      ctx.quadraticCurveTo(18, -42, 22, 0);
      ctx.closePath();
      ctx.fill();

      // Sash / obi ribbon
      ctx.fillStyle = cfg.accent;
      ctx.fillRect(-13, -40, 26, 7);

      // Head
      ctx.fillStyle = '#e7d9c9';
      ctx.beginPath();
      ctx.arc(0, -76, 12, 0, Math.PI * 2);
      ctx.fill();

      // Distinct silhouette headpiece
      if (id === 'kitsune') {
        ctx.fillStyle = '#f8f2ec';
        ctx.beginPath();
        ctx.moveTo(-11, -83);
        ctx.lineTo(-14, -99);
        ctx.lineTo(-2, -87);
        ctx.moveTo(11, -83);
        ctx.lineTo(14, -99);
        ctx.lineTo(2, -87);
        ctx.fill();
        ctx.fillStyle = cfg.accent;
        ctx.beginPath();
        ctx.arc(6, -77, 2.5, 0, Math.PI * 2);
        ctx.fill();
      } else if (id === 'crane') {
        ctx.fillStyle = cfg.robe;
        ctx.beginPath();
        ctx.arc(-2, -82, 11, Math.PI, 0);
        ctx.fill();
        ctx.fillStyle = cfg.accent;
        ctx.beginPath();
        ctx.ellipse(-11, -82, 8, 3.5, -0.5, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // Traveler wide woven hat (kasa)
        ctx.fillStyle = '#241b25';
        ctx.beginPath();
        ctx.moveTo(-26, -80);
        ctx.quadraticCurveTo(0, -104, 26, -80);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = cfg.accent;
        ctx.lineWidth = 1.4;
        ctx.stroke();
      }
    }

    ctx.restore();
  }
}
