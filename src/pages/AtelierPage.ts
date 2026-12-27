import type { AudioEngine } from '../audio/AudioEngine';
import { festivalStore, type AtelierItem, type FestivalStoreState } from '../core/store';

const SKY_GRADIENTS: Record<FestivalStoreState['atelierSky'], { label: string; css: string; top: string; bot: string }> = {
  indigo: { label: 'Midnight', css: 'linear-gradient(180deg,#050a18 0%,#122544 58%,#081426 100%)', top: '#050a18', bot: '#122544' },
  twilight: { label: 'Rose Dusk', css: 'linear-gradient(180deg,#120d26 0%,#3c2345 55%,#14162c 100%)', top: '#120d26', bot: '#3c2345' },
  jade: { label: 'Moon Jade', css: 'linear-gradient(180deg,#051318 0%,#11383d 56%,#071b22 100%)', top: '#051318', bot: '#11383d' },
  dawn: { label: 'Golden Dawn', css: 'linear-gradient(180deg,#1a132c 0%,#54323f 56%,#1f1c30 100%)', top: '#1a132c', bot: '#54323f' },
};

const PALETTE_ITEMS: { kind: AtelierItem['kind']; label: string; glyph: string }[] = [
  { kind: 'lantern-wish', label: 'Wish Lantern', glyph: '🏮' },
  { kind: 'lantern-elder', label: 'Hearth Lantern', glyph: '🔴' },
  { kind: 'lantern-lotus', label: 'Lotus Lamp', glyph: '🪷' },
  { kind: 'lantern-sakura', label: 'Sakura Globe', glyph: '🌸' },
  { kind: 'torii', label: 'Mini Torii', glyph: '⛩️' },
  { kind: 'crane', label: 'Paper Crane', glyph: '🕊️' },
  { kind: 'chime', label: 'Wind Chime', glyph: '🎐' },
  { kind: 'jar', label: 'Firefly Jar', glyph: '✨' },
  { kind: 'branch', label: 'Sakura Branch', glyph: '🌺' },
  { kind: 'pebble', label: 'Moonstone', glyph: '🪨' },
];

const GLOW_WORDS = ['光 · Light', '願 · Wish', '夢 · Dream', '和 · Peace', '星 · Star', '愛 · Warmth', '希望 · Hope'];

/**
 * Interactive Lantern Atelier — an aesthetic sandbox page where players
 * drag, resize, rotate, light/dim festival treasures, chime hanging bells,
 * float glowy calligraphic word stamps, and export a PNG wallpaper snapshot.
 */
export class AtelierPage {
  private container: HTMLElement;
  private audio: AudioEngine;
  private items: AtelierItem[] = [];
  private sky: FestivalStoreState['atelierSky'] = 'indigo';
  private selectedId: string | null = null;
  private active = false;
  private stageEl!: HTMLElement;
  private dragState: { id: string; startX: number; startY: number; origX: number; origY: number } | null = null;

  constructor(container: HTMLElement, audio: AudioEngine) {
    this.container = container;
    this.audio = audio;
    const saved = festivalStore.get();
    this.items = saved.atelierItems.map((i) => ({ ...i }));
    this.sky = saved.atelierSky;
    this.mount();
  }

  public setActive(active: boolean): void {
    this.active = active;
    if (active) {
      this.renderItems();
    }
  }

  private mount(): void {
    const skyBtns = (Object.keys(SKY_GRADIENTS) as FestivalStoreState['atelierSky'][])
      .map(
        (key) => `
          <button class="pill-chip ${key === this.sky ? 'is-active' : ''}" data-sky="${key}">${SKY_GRADIENTS[key].label}</button>
        `,
      )
      .join('');

    const itemBtns = PALETTE_ITEMS.map(
      (p) => `
        <button class="atelier-add-btn" data-add="${p.kind}" title="Add ${p.label}">
          <span>${p.glyph}</span><small>${p.label}</small>
        </button>
      `,
    ).join('');

    const wordBtns = GLOW_WORDS.map(
      (w) => `<button class="word-chip" data-word="${w}">${w}</button>`,
    ).join('');

    this.container.innerHTML = `
      <div class="atelier-page" data-ref="atelier-bg" style="background:${SKY_GRADIENTS[this.sky].css}">
        <div class="atelier-stars"></div>
        <div class="atelier-moon"></div>

        <div class="wish-header-floating">
          <div class="page-title-block">
            <span class="page-kanji glow-text">工</span>
            <div>
              <h1 class="page-heading glow-text-soft">Lantern Atelier</h1>
              <p class="page-sub">Drag, resize, light & arrange your own ethereal shrine scene · Click wind chimes to ring</p>
            </div>
          </div>
          <div class="atelier-top-controls">
            ${skyBtns}
            <button class="btn-primary btn-sm" data-ref="btn-snapshot">Save PNG</button>
          </div>
        </div>

        <div class="atelier-stage" data-ref="atelier-stage"></div>

        <div class="atelier-selection-bar glass-panel" data-ref="sel-bar" hidden>
          <button class="sel-btn" data-ref="sel-lit">💡 Light / Dim</button>
          <button class="sel-btn" data-ref="sel-smaller">−</button>
          <button class="sel-btn" data-ref="sel-bigger">+</button>
          <button class="sel-btn" data-ref="sel-rot-l">⟲</button>
          <button class="sel-btn" data-ref="sel-rot-r">⟳</button>
          <button class="sel-btn sel-danger" data-ref="sel-del">Delete</button>
        </div>

        <div class="atelier-dock glass-panel">
          <div class="dock-row">${itemBtns}</div>
          <div class="dock-words">
            <span class="mini-label">GLOW WORDS</span>
            <div class="chip-scroll">${wordBtns}</div>
          </div>
        </div>
      </div>
    `;

    this.stageEl = this.container.querySelector('[data-ref="atelier-stage"]')!;
    this.bindEvents();
    this.renderItems();
  }

  private bindEvents(): void {
    this.container.querySelectorAll<HTMLButtonElement>('[data-sky]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.sky = btn.dataset.sky as FestivalStoreState['atelierSky'];
        const bg = this.container.querySelector<HTMLElement>('[data-ref="atelier-bg"]')!;
        bg.style.background = SKY_GRADIENTS[this.sky].css;
        this.container.querySelectorAll('[data-sky]').forEach((b) => b.classList.remove('is-active'));
        btn.classList.add('is-active');
        this.audio.unlock();
        this.audio.playChimeNote(4, 0.6);
        this.persist();
      });
    });

    this.container.querySelectorAll<HTMLButtonElement>('[data-add]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const kind = btn.dataset.add as AtelierItem['kind'];
        this.addItem(kind);
      });
    });

    this.container.querySelectorAll<HTMLButtonElement>('[data-word]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.addItem('word', btn.dataset.word ?? '光 · Light');
      });
    });

    this.container.querySelector('[data-ref="btn-snapshot"]')?.addEventListener('click', () => {
      this.exportSnapshot();
    });

    this.container.querySelector('[data-ref="sel-lit"]')?.addEventListener('click', () => this.mutateSelected((it) => (it.lit = !it.lit)));
    this.container.querySelector('[data-ref="sel-bigger"]')?.addEventListener('click', () => this.mutateSelected((it) => (it.scale = Math.min(2.1, it.scale + 0.14))));
    this.container.querySelector('[data-ref="sel-smaller"]')?.addEventListener('click', () => this.mutateSelected((it) => (it.scale = Math.max(0.55, it.scale - 0.14))));
    this.container.querySelector('[data-ref="sel-rot-l"]')?.addEventListener('click', () => this.mutateSelected((it) => (it.rotation -= 12)));
    this.container.querySelector('[data-ref="sel-rot-r"]')?.addEventListener('click', () => this.mutateSelected((it) => (it.rotation += 12)));
    this.container.querySelector('[data-ref="sel-del"]')?.addEventListener('click', () => {
      if (!this.selectedId) return;
      this.items = this.items.filter((i) => i.id !== this.selectedId);
      this.selectedId = null;
      this.persist();
      this.renderItems();
    });

    // Clear selection on background click
    this.stageEl.addEventListener('pointerdown', (e) => {
      if (e.target === this.stageEl) {
        this.selectedId = null;
        this.syncSelectionBar();
        this.renderItems();
      }
    });

    window.addEventListener('pointermove', (e) => {
      if (!this.active || !this.dragState) return;
      const rect = this.stageEl.getBoundingClientRect();
      const dx = (e.clientX - this.dragState.startX) / rect.width;
      const dy = (e.clientY - this.dragState.startY) / rect.height;
      const target = this.items.find((i) => i.id === this.dragState!.id);
      if (!target) return;
      target.x = Math.max(0.05, Math.min(0.95, this.dragState.origX + dx));
      target.y = Math.max(0.12, Math.min(0.84, this.dragState.origY + dy));
      const el = this.stageEl.querySelector<HTMLElement>(`[data-item-id="${target.id}"]`);
      if (el) {
        el.style.left = `${target.x * 100}%`;
        el.style.top = `${target.y * 100}%`;
      }
    });

    window.addEventListener('pointerup', () => {
      if (this.dragState) {
        this.dragState = null;
        this.persist();
      }
    });
  }

  private addItem(kind: AtelierItem['kind'], label?: string): void {
    this.audio.unlock();
    this.audio.playChimeNote(kind === 'chime' ? 7 : 4, 0.72);
    const id = `item-${Date.now()}-${Math.floor(Math.random() * 999)}`;
    this.items.push({
      id,
      kind,
      x: 0.3 + Math.random() * 0.4,
      y: 0.28 + Math.random() * 0.38,
      scale: 1,
      rotation: 0,
      lit: true,
      label,
      zIndex: this.items.length + 2,
    });
    this.selectedId = id;
    this.persist();
    this.renderItems();
  }

  private mutateSelected(fn: (item: AtelierItem) => void): void {
    const it = this.items.find((i) => i.id === this.selectedId);
    if (!it) return;
    fn(it);
    this.audio.unlock();
    this.audio.playChimeNote(5, 0.65);
    this.persist();
    this.renderItems();
  }

  private persist(): void {
    festivalStore.saveAtelier(this.items, this.sky);
  }

  private syncSelectionBar(): void {
    const bar = this.container.querySelector<HTMLElement>('[data-ref="sel-bar"]');
    if (bar) bar.hidden = !this.selectedId;
  }

  private renderItems(): void {
    this.stageEl.innerHTML = '';
    for (const item of this.items) {
      const el = document.createElement('div');
      el.className = `atelier-obj obj-${item.kind} ${item.lit ? 'is-lit' : 'is-dim'} ${item.id === this.selectedId ? 'is-selected' : ''}`;
      el.dataset.itemId = item.id;
      el.style.left = `${item.x * 100}%`;
      el.style.top = `${item.y * 100}%`;
      el.style.zIndex = String(item.zIndex);
      el.style.transform = `translate(-50%, -50%) scale(${item.scale}) rotate(${item.rotation}deg)`;
      el.innerHTML = this.renderItemMarkup(item);

      el.addEventListener('pointerdown', (e) => {
        e.stopPropagation();
        this.audio.unlock();
        this.selectedId = item.id;
        if (item.kind === 'chime') {
          this.audio.playChimeNote(6 + Math.floor(Math.random() * 4), 1.0);
          el.classList.remove('chime-ring');
          void el.offsetWidth;
          el.classList.add('chime-ring');
        } else {
          this.audio.playChimeNote(2, 0.45);
        }
        this.dragState = {
          id: item.id,
          startX: e.clientX,
          startY: e.clientY,
          origX: item.x,
          origY: item.y,
        };
        this.syncSelectionBar();
        this.stageEl.querySelectorAll('.atelier-obj').forEach((n) => n.classList.remove('is-selected'));
        el.classList.add('is-selected');
      });

      this.stageEl.appendChild(el);
    }
    this.syncSelectionBar();
  }

  private renderItemMarkup(item: AtelierItem): string {
    switch (item.kind) {
      case 'word':
        return `<span class="atelier-word-glow">${item.label ?? '光 · Light'}</span>`;
      case 'lantern-wish':
        return `<div class="svg-lantern wish"><span></span></div>`;
      case 'lantern-elder':
        return `<div class="svg-lantern elder"><span></span></div>`;
      case 'lantern-lotus':
        return `<div class="svg-lantern lotus"><span></span></div>`;
      case 'lantern-sakura':
        return `<div class="svg-lantern sakura"><span></span></div>`;
      case 'torii':
        return `<div class="atelier-glyph torii-glyph">⛩️</div>`;
      case 'crane':
        return `<div class="atelier-glyph">🕊️</div>`;
      case 'chime':
        return `<div class="atelier-glyph">🎐</div>`;
      case 'jar':
        return `<div class="atelier-jar"><span></span></div>`;
      case 'branch':
        return `<div class="atelier-glyph branch-glyph">🌺</div>`;
      case 'pebble':
        return `<div class="atelier-pebble"></div>`;
    }
  }

  /** Renders a crisp downloadable PNG wallpaper of the player's arranged shrine scene. */
  private exportSnapshot(): void {
    const out = document.createElement('canvas');
    out.width = 1600;
    out.height = 900;
    const ctx = out.getContext('2d');
    if (!ctx) return;

    const pal = SKY_GRADIENTS[this.sky];
    const grad = ctx.createLinearGradient(0, 0, 0, out.height);
    grad.addColorStop(0, pal.top);
    grad.addColorStop(1, pal.bot);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, out.width, out.height);

    // Stars & moon
    for (let i = 0; i < 120; i++) {
      ctx.fillStyle = `rgba(255,248,230,${0.25 + Math.random() * 0.6})`;
      ctx.beginPath();
      ctx.arc(Math.random() * out.width, Math.random() * out.height * 0.72, 1 + Math.random() * 2, 0, Math.PI * 2);
      ctx.fill();
    }
    const mh = ctx.createRadialGradient(1240, 190, 20, 1240, 190, 210);
    mh.addColorStop(0, 'rgba(255,238,195,0.42)');
    mh.addColorStop(1, 'rgba(255,238,195,0)');
    ctx.fillStyle = mh;
    ctx.beginPath();
    ctx.arc(1240, 190, 210, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff0cc';
    ctx.beginPath();
    ctx.arc(1240, 190, 42, 0, Math.PI * 2);
    ctx.fill();

    // Draw arranged items
    for (const item of this.items) {
      const x = item.x * out.width;
      const y = item.y * out.height;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate((item.rotation * Math.PI) / 180);
      ctx.scale(item.scale, item.scale);
      if (item.kind === 'word') {
        ctx.font = 'italic 600 44px "Cormorant Garamond", Georgia, serif';
        ctx.textAlign = 'center';
        ctx.shadowColor = 'rgba(255,212,130,0.9)';
        ctx.shadowBlur = 24;
        ctx.fillStyle = '#fff6de';
        ctx.fillText(item.label ?? '光 · Light', 0, 12);
      } else if (item.kind.startsWith('lantern-')) {
        const col =
          item.kind === 'lantern-lotus'
            ? '#5ee6c5'
            : item.kind === 'lantern-elder'
              ? '#f06e4d'
              : item.kind === 'lantern-sakura'
                ? '#ff9ec7'
                : '#ffbe55';
        if (item.lit) {
          const lg = ctx.createRadialGradient(0, 0, 4, 0, 0, 95);
          lg.addColorStop(0, `${col}aa`);
          lg.addColorStop(1, `${col}00`);
          ctx.fillStyle = lg;
          ctx.beginPath();
          ctx.arc(0, 0, 95, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = item.lit ? col : '#404055';
        ctx.beginPath();
        ctx.roundRect(-24, -32, 48, 60, 14);
        ctx.fill();
      } else {
        ctx.font = '68px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const glyph = PALETTE_ITEMS.find((p) => p.kind === item.kind)?.glyph ?? '✨';
        ctx.fillText(glyph, 0, 0);
      }
      ctx.restore();
    }

    // Subtle signature watermark
    ctx.font = 'italic 500 22px "Cormorant Garamond", Georgia, serif';
    ctx.fillStyle = 'rgba(255,240,200,0.62)';
    ctx.textAlign = 'right';
    ctx.fillText('Lantern Drift · 灯籠流し', out.width - 36, out.height - 28);

    const link = document.createElement('a');
    link.download = `lantern-drift-atelier-${this.sky}.png`;
    link.href = out.toDataURL('image/png');
    link.click();
    this.audio.unlock();
    this.audio.playWishRelease();
  }
}
