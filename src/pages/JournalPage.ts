import type { AudioEngine } from '../audio/AudioEngine';
import { formatScore } from '../core/math';
import { FESTIVAL_BADGES, festivalStore, type PageRoute } from '../core/store';

/**
 * Shrine Keepsake Journal — displays released wishes as glowing levitating cards,
 * unlockable festival badges, overall sanctuary statistics, and quick links.
 */
export class JournalPage {
  private container: HTMLElement;
  private audio: AudioEngine;
  private onNavigate: (route: PageRoute) => void;

  constructor(container: HTMLElement, audio: AudioEngine, onNavigate: (route: PageRoute) => void) {
    this.container = container;
    this.audio = audio;
    this.onNavigate = onNavigate;
    festivalStore.subscribe(() => {
      if (!this.container.hidden) this.render();
    });
  }

  public setActive(active: boolean): void {
    if (active) {
      this.render();
    }
  }

  private render(): void {
    const s = festivalStore.get();
    const totalStars = s.stageStars.reduce((acc, v) => acc + v, 0);

    const badgeCards = FESTIVAL_BADGES.map((b) => {
      const unlocked = s.unlockedBadges.includes(b.id);
      return `
        <div class="badge-card ${unlocked ? 'is-unlocked' : 'is-locked'}">
          <div class="badge-icon">${unlocked ? b.icon : '◇'}</div>
          <div class="badge-meta">
            <div class="badge-title">${b.title} <span class="badge-kanji">${b.kanji}</span></div>
            <div class="badge-desc">${b.desc}</div>
          </div>
        </div>
      `;
    }).join('');

    const wishCards = s.wishes
      .map(
        (w) => `
          <div class="wish-card theme-${w.theme}">
            <div class="wish-card-glow"></div>
            <p class="wish-card-text glow-text-soft">“${escapeHtml(w.text)}”</p>
            <div class="wish-card-foot">
              <span>— ${escapeHtml(w.author)}</span>
              <button class="wish-del-btn" data-del="${w.id}" title="Let wish fade">×</button>
            </div>
          </div>
        `,
      )
      .join('');

    this.container.innerHTML = `
      <div class="journal-page">
        <div class="journal-bg-glow"></div>
        <div class="journal-scroll">
          <header class="journal-hero">
            <div class="jp-subtitle glow-text">栞 · 記念帖</div>
            <h1 class="journal-title glow-text-soft">Shrine Keepsake</h1>
            <p class="hero-tagline">Every lantern you guided, melody you chimed, and wish you released into the night sky lives here.</p>
          </header>

          <section class="journal-stats-grid">
            <div class="j-stat glass-panel">
              <span class="j-val glow-text">${s.totalGuided}</span>
              <span class="j-lbl">Lanterns Guided</span>
            </div>
            <div class="j-stat glass-panel">
              <span class="j-val glow-text">${formatScore(s.highScore)}</span>
              <span class="j-lbl">Best River Score</span>
            </div>
            <div class="j-stat glass-panel">
              <span class="j-val glow-text">${s.wishes.length}</span>
              <span class="j-lbl">Sky Wishes</span>
            </div>
            <div class="j-stat glass-panel">
              <span class="j-val glow-text">${totalStars}/12 ★</span>
              <span class="j-lbl">Journey Stars</span>
            </div>
            <div class="j-stat glass-panel">
              <span class="j-val glow-text">${formatScore(s.chimeHighScore)}</span>
              <span class="j-lbl">Star Chimes Best</span>
            </div>
            <div class="j-stat glass-panel">
              <span class="j-val glow-text">🌸 ${s.petals}</span>
              <span class="j-lbl">Festival Petals</span>
            </div>
          </section>

          <section class="journal-section">
            <div class="section-head">
              <h2 class="section-title glow-text-soft">Festival Keepsakes</h2>
              <span class="section-count">${s.unlockedBadges.length}/${FESTIVAL_BADGES.length} Unlocked</span>
            </div>
            <div class="badge-grid">${badgeCards}</div>
          </section>

          <section class="journal-section">
            <div class="section-head">
              <h2 class="section-title glow-text-soft">Glowing Wish Archive</h2>
              <button class="btn-secondary btn-sm" data-goto="wishes">＋ Light New Wish</button>
            </div>
            <div class="wish-archive-grid">${wishCards || '<p class="empty-note">Release your first lantern in Sky Wishes to see it shine here.</p>'}</div>
          </section>

          <section class="journal-quick-row">
            <button class="btn-primary" data-goto="river">Play River Drift</button>
            <button class="btn-secondary" data-goto="chimes">Play Star Chimes</button>
            <button class="btn-secondary" data-goto="atelier">Open Atelier</button>
          </section>
        </div>
      </div>
    `;

    this.container.querySelectorAll<HTMLButtonElement>('[data-del]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.del;
        if (id) festivalStore.removeWish(id);
      });
    });

    this.container.querySelectorAll<HTMLButtonElement>('[data-goto]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.audio.unlock();
        this.audio.playChimeNote(4, 0.7);
        const route = btn.dataset.goto as PageRoute;
        this.onNavigate(route);
      });
    });
  }
}

function escapeHtml(raw: string): string {
  return raw
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}
