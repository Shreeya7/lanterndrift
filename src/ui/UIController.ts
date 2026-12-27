import { RIPPLE_COOLDOWN } from '../core/constants';
import { formatScore } from '../core/math';
import type { HUDState } from '../core/types';
import type { GameEngine } from '../game/GameEngine';
import { STAGES } from '../game/stages';

/**
 * Manages the minimal, atmospheric DOM overlay layer sitting above the live canvas.
 * Handles the Title Screen, Stage Picker, In-Game HUD, Pause, Results, and Guide modal.
 */
export class UIController {
  private root: HTMLElement;
  private engine: GameEngine;
  private showGuide = false;
  private lastPhase = '';
  private lastState: HUDState | null = null;
  private hudRefs: {
    score?: HTMLElement;
    delivered?: HTMLElement;
    lost?: HTMLElement;
    inkFill?: HTMLElement;
    rippleBtn?: HTMLButtonElement;
    rippleText?: HTMLElement;
    clusterPill?: HTMLElement;
    tipBar?: HTMLElement;
    muteBtn?: HTMLButtonElement;
    phaseLabel?: HTMLElement;
  } = {};

  constructor(root: HTMLElement, engine: GameEngine) {
    this.root = root;
    this.engine = engine;
  }

  public update(state: HUDState): void {
    this.lastState = state;
    // Re-render full overlay tree only when phase changes or guide toggled
    if (state.phase !== this.lastPhase) {
      this.lastPhase = state.phase;
      this.showGuide = false;
      this.renderScreen(state);
      return;
    }

    if (state.phase === 'playing') {
      this.patchHUD(state);
    } else if (state.phase === 'title') {
      // Keep mute icon in sync on title screen without tearing down modal
      const muteBtn = this.root.querySelector<HTMLButtonElement>('[data-action="mute"]');
      if (muteBtn) muteBtn.textContent = state.muted ? '🔇' : '♪';
    }
  }

  private renderScreen(state: HUDState): void {
    this.hudRefs = {};
    if (state.phase === 'title') {
      this.renderTitle(state);
    } else if (state.phase === 'playing') {
      this.renderHUD(state);
      this.patchHUD(state);
    } else if (state.phase === 'paused') {
      this.renderHUD(state);
      this.patchHUD(state);
      this.root.insertAdjacentHTML(
        'beforeend',
        `
        <div class="modal-backdrop">
          <div class="modal-card">
            <div class="eyebrow">PAUSED · 静寂</div>
            <h2 class="modal-title">${state.stageName}</h2>
            <div class="stats-row">
              <div class="stat"><span class="stat-val">${formatScore(state.score)}</span><span class="stat-lbl">Wish Score</span></div>
              <div class="stat"><span class="stat-val">${state.delivered}${state.mode === 'journey' ? `/${state.targetDelivered}` : ''}</span><span class="stat-lbl">Guided</span></div>
              <div class="stat"><span class="stat-val">×${Math.max(1, state.bestCluster)}</span><span class="stat-lbl">Best Cluster</span></div>
            </div>
            <div class="modal-actions">
              <button class="btn-primary" data-action="resume">Resume Drift</button>
              <button class="btn-secondary" data-action="restart">Restart</button>
              <button class="btn-ghost" data-action="title">Return to Shore</button>
            </div>
          </div>
        </div>
        `,
      );
      this.bindActionButtons();
    } else if (state.phase === 'stage_clear') {
      this.renderResultModal(state, 'clear');
    } else if (state.phase === 'victory') {
      this.renderResultModal(state, 'victory');
    } else if (state.phase === 'game_over') {
      this.renderResultModal(state, 'gameover');
    }
  }

  private renderTitle(state: HUDState): void {
    const stars = this.engine.getStageStars();
    const stageButtons = STAGES.map((s, idx) => {
      const earned = stars[idx] ?? 0;
      const starGlyphs = [0, 1, 2].map((k) => (k < earned ? '★' : '☆')).join('');
      return `
        <button class="stage-chip" data-stage="${idx}" title="${s.subtitle}">
          <span class="chip-roman">${s.roman}</span>
          <span class="chip-name">${s.name}</span>
          <span class="chip-stars">${starGlyphs}</span>
        </button>
      `;
    }).join('');

    this.root.innerHTML = `
      <div class="title-shell">
        <div class="title-top-bar">
          <div class="festival-badge">Tōrō Nagashi × Yi Peng Festival</div>
          <div class="top-icons">
            <button class="icon-btn" data-action="guide" title="How to Play">?</button>
            <button class="icon-btn" data-action="mute" title="Toggle Sound (M)">${state.muted ? '🔇' : '♪'}</button>
          </div>
        </div>

        <div class="title-hero">
          <div class="jp-subtitle">灯籠流し</div>
          <h1 class="game-title">Lantern Drift</h1>
          <p class="hero-tagline">
            Paint silk river currents, weave drifting paper lanterns into warm harmony clusters, and guide wishes to the glowing shrine gates.
          </p>

          <div class="cta-row">
            <button class="btn-primary btn-lg" data-action="play-journey">
              Begin Journey
            </button>
            <button class="btn-secondary btn-lg" data-action="play-endless">
              Endless River
            </button>
          </div>

          <div class="stage-picker">
            <div class="picker-label">Festival Stages</div>
            <div class="stage-grid">${stageButtons}</div>
          </div>
        </div>

        <div class="title-footer">
          <div class="lantern-legend">
            <span><i class="dot dot-wish"></i>Wish Lantern</span>
            <span><i class="dot dot-elder"></i>Elder Hearth (warms neighbors)</span>
            <span><i class="dot dot-lotus"></i>Jade Lotus (bonus score & ink)</span>
          </div>
          ${state.highScore > 0 ? `<div class="best-badge">Best Score: ${formatScore(state.highScore)} · Guided: ${state.totalLanternsEverGuided}</div>` : ''}
        </div>
      </div>
      ${this.showGuide ? this.guideModalMarkup() : ''}
    `;

    this.bindActionButtons();
    this.root.querySelectorAll<HTMLButtonElement>('[data-stage]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.dataset.stage ?? 0);
        this.engine.startJourney(idx);
      });
    });
  }

  private renderHUD(state: HUDState): void {
    this.root.innerHTML = `
      <div class="hud-top">
        <div class="hud-cluster">
          <div class="hud-card hud-stage">
            <span class="hud-jp">${state.stageJapanese}</span>
            <div>
              <div class="hud-stage-title">${state.mode === 'journey' ? `Stage ${state.stageRoman} · ${state.stageName}` : state.stageName}</div>
              <div class="hud-sub" data-ref="phaseLabel">${state.mode === 'endless' ? state.moonPhaseName : 'Guide lanterns to the Shrine Gate'}</div>
            </div>
          </div>

          <div class="hud-card hud-metric">
            <span class="metric-label">${state.mode === 'journey' ? 'GUIDED' : 'LANTERNS'}</span>
            <span class="metric-val" data-ref="delivered">0</span>
          </div>

          <div class="hud-card hud-metric">
            <span class="metric-label">FLAME LOST</span>
            <span class="metric-val metric-warn" data-ref="lost">0/${state.maxLost}</span>
          </div>
        </div>

        <div class="hud-cluster">
          <div class="hud-card hud-metric hud-harmony" data-ref="clusterPill">
            <span class="metric-label">HARMONY</span>
            <span class="metric-val metric-gold">×1</span>
          </div>

          <div class="hud-card hud-metric">
            <span class="metric-label">SCORE</span>
            <span class="metric-val" data-ref="score">0</span>
          </div>

          <div class="top-icons">
            <button class="icon-btn" data-action="mute" data-ref="muteBtn" title="Mute / Unmute (M)">${state.muted ? '🔇' : '♪'}</button>
            <button class="icon-btn" data-action="restart" title="Restart (R)">↻</button>
            <button class="icon-btn" data-action="pause" title="Pause (Esc)">⏸</button>
          </div>
        </div>
      </div>

      <div class="hud-tip" data-ref="tipBar"></div>

      <div class="hud-bottom">
        <div class="ink-meter" title="Spirit Ink regenerates automatically while you drift">
          <span class="ink-label">CURRENT INK</span>
          <div class="ink-track"><div class="ink-fill" data-ref="inkFill"></div></div>
        </div>

        <button class="ripple-btn" data-action="ripple" data-ref="rippleBtn" title="Right-click, double-tap, or press Shift/Space">
          <span class="ripple-icon">◎</span>
          <span data-ref="rippleText">Golden Ripple</span>
          <kbd>Shift</kbd>
        </button>
      </div>
    `;

    this.hudRefs = {
      score: this.root.querySelector<HTMLElement>('[data-ref="score"]') ?? undefined,
      delivered: this.root.querySelector<HTMLElement>('[data-ref="delivered"]') ?? undefined,
      lost: this.root.querySelector<HTMLElement>('[data-ref="lost"]') ?? undefined,
      inkFill: this.root.querySelector<HTMLElement>('[data-ref="inkFill"]') ?? undefined,
      rippleBtn: this.root.querySelector<HTMLButtonElement>('[data-ref="rippleBtn"]') ?? undefined,
      rippleText: this.root.querySelector<HTMLElement>('[data-ref="rippleText"]') ?? undefined,
      clusterPill: this.root.querySelector<HTMLElement>('[data-ref="clusterPill"]') ?? undefined,
      tipBar: this.root.querySelector<HTMLElement>('[data-ref="tipBar"]') ?? undefined,
      muteBtn: this.root.querySelector<HTMLButtonElement>('[data-ref="muteBtn"]') ?? undefined,
      phaseLabel: this.root.querySelector<HTMLElement>('[data-ref="phaseLabel"]') ?? undefined,
    };

    this.bindActionButtons();
  }

  private patchHUD(state: HUDState): void {
    if (this.hudRefs.score) this.hudRefs.score.textContent = formatScore(state.score);
    if (this.hudRefs.delivered) {
      this.hudRefs.delivered.textContent =
        state.mode === 'journey' ? `${state.delivered}/${state.targetDelivered}` : `${state.delivered}`;
    }
    if (this.hudRefs.lost) {
      this.hudRefs.lost.textContent = `${state.lost}/${state.maxLost}`;
      this.hudRefs.lost.classList.toggle('metric-danger', state.lost >= state.maxLost - 1);
    }
    if (this.hudRefs.inkFill) {
      this.hudRefs.inkFill.style.width = `${Math.round(state.ink)}%`;
    }
    if (this.hudRefs.rippleBtn && this.hudRefs.rippleText) {
      const ready = state.rippleCooldown <= 0.01;
      this.hudRefs.rippleBtn.disabled = !ready;
      this.hudRefs.rippleBtn.classList.toggle('is-ready', ready);
      this.hudRefs.rippleText.textContent = ready
        ? 'Golden Ripple'
        : `Warming ${Math.ceil(state.rippleCooldown * RIPPLE_COOLDOWN)}s`;
    }
    if (this.hudRefs.clusterPill) {
      const mult = Math.max(1, state.currentMaxCluster);
      const valEl = this.hudRefs.clusterPill.querySelector('.metric-val');
      if (valEl) valEl.textContent = `×${mult}`;
      this.hudRefs.clusterPill.classList.toggle('is-active', mult >= 2);
    }
    if (this.hudRefs.tipBar) {
      if (state.tip) {
        this.hudRefs.tipBar.textContent = state.tip;
        this.hudRefs.tipBar.classList.add('is-visible');
      } else {
        this.hudRefs.tipBar.classList.remove('is-visible');
      }
    }
    if (this.hudRefs.muteBtn) {
      this.hudRefs.muteBtn.textContent = state.muted ? '🔇' : '♪';
    }
    if (this.hudRefs.phaseLabel && state.mode === 'endless') {
      this.hudRefs.phaseLabel.textContent = state.moonPhaseName;
    }
  }

  private renderResultModal(state: HUDState, variant: 'clear' | 'victory' | 'gameover'): void {
    const stars = [0, 1, 2]
      .map((i) => `<span class="star ${i < state.starsEarned ? 'lit' : ''}">★</span>`)
      .join('');

    const eyebrow =
      variant === 'victory'
        ? 'FESTIVAL COMPLETE · 満願'
        : variant === 'clear'
          ? `STAGE ${state.stageRoman} COMPLETE · ${state.stageJapanese}`
          : 'RIVER GREW COLD · 宵闇';

    const title =
      variant === 'victory'
        ? 'The Sky Blooms with Wishes'
        : variant === 'clear'
          ? state.stageName
          : 'Too Many Flames Faded';

    const subtitle =
      variant === 'victory'
        ? 'Every lantern you guided across the four stages rose into the night sky above the shrine.'
        : variant === 'clear'
          ? 'Your tethered lanterns warmed one another past the shadows. Ready for the next stretch of river?'
          : state.mode === 'endless'
            ? `You guided ${state.delivered} lanterns under the ${state.moonPhaseName}.`
            : 'Keep lanterns clustered near Crimson Elder hearths and tap Golden Ripple to calm cold mist.';

    const primaryAction =
      variant === 'clear'
        ? `<button class="btn-primary" data-action="next-stage">Next Stage</button>`
        : variant === 'victory'
          ? `<button class="btn-primary" data-action="play-endless">Enter Endless River</button>`
          : `<button class="btn-primary" data-action="restart">Try Again</button>`;

    this.root.innerHTML = `
      <div class="modal-backdrop">
        <div class="modal-card modal-result">
          <div class="eyebrow">${eyebrow}</div>
          <h2 class="modal-title">${title}</h2>
          ${variant !== 'gameover' ? `<div class="star-row">${stars}</div>` : ''}
          <p class="modal-sub">${subtitle}</p>
          <div class="stats-row">
            <div class="stat"><span class="stat-val">${formatScore(state.score)}</span><span class="stat-lbl">Wish Score</span></div>
            <div class="stat"><span class="stat-val">${state.delivered}</span><span class="stat-lbl">Guided</span></div>
            <div class="stat"><span class="stat-val">×${Math.max(1, state.bestCluster)}</span><span class="stat-lbl">Peak Cluster</span></div>
            <div class="stat"><span class="stat-val">${state.lost}</span><span class="stat-lbl">Extinguished</span></div>
          </div>
          <div class="modal-actions">
            ${primaryAction}
            ${variant === 'clear' ? `<button class="btn-secondary" data-action="restart">Replay</button>` : ''}
            <button class="btn-ghost" data-action="title">Return to Shore</button>
          </div>
        </div>
      </div>
    `;

    this.bindActionButtons();
  }

  private guideModalMarkup(): string {
    return `
      <div class="modal-backdrop" data-action="close-guide-bg">
        <div class="modal-card guide-card">
          <div class="eyebrow">HOW TO PLAY · 遊び方</div>
          <h2 class="modal-title">Guide the Wish Lanterns</h2>
          <ul class="guide-list">
            <li><strong>Paint Currents:</strong> Drag anywhere on the river to paint golden silk flow ribbons that curve drifting lanterns around rocks and toward the Shrine Gates.</li>
            <li><strong>Share Flame (Core Twist):</strong> Bring 2+ lanterns close together to weave luminous resonance threads. Linked lanterns shield each other from cold mist, multiply your score, and trigger a <em>Wish Ascent</em> in clusters of 3+!</li>
            <li><strong>Golden Ripple:</strong> Press <kbd>Shift</kbd>, <kbd>Space</kbd>, Right-click, or double-tap to radiate a warming wave that parts Cold Mist and calms Shadow Vortices.</li>
            <li><strong>Three Lanterns:</strong> Gold <em>Wish</em> lanterns, Crimson <em>Elder</em> hearths (radiate warmth to allies), and Jade <em>Lotus</em> blooms (restore ink & warm the entire river on arrival).</li>
          </ul>
          <div class="modal-actions">
            <button class="btn-primary" data-action="close-guide">Got It</button>
          </div>
        </div>
      </div>
    `;
  }

  private bindActionButtons(): void {
    this.root.querySelectorAll<HTMLElement>('[data-action]').forEach((el) => {
      el.addEventListener('click', (e) => {
        const action = el.dataset.action;
        if (action === 'close-guide-bg' && e.target !== el) return;

        switch (action) {
          case 'play-journey':
            this.engine.startJourney(0);
            break;
          case 'play-endless':
            this.engine.startEndless();
            break;
          case 'next-stage':
            this.engine.startNextStage();
            break;
          case 'resume':
          case 'pause':
            this.engine.togglePause();
            break;
          case 'restart':
            this.engine.restartCurrent();
            break;
          case 'title':
            this.engine.returnToTitle();
            break;
          case 'mute':
            this.engine.toggleMute();
            break;
          case 'ripple':
            this.engine.triggerRipple();
            break;
          case 'guide':
            this.showGuide = true;
            if (this.lastState) this.renderTitle(this.lastState);
            break;
          case 'close-guide':
          case 'close-guide-bg':
            this.showGuide = false;
            if (this.lastState) this.renderTitle(this.lastState);
            break;
        }
      });
    });
  }
}
