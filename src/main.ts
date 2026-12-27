import './styles.css';
import './styles/pages.css';
import { festivalStore, type PageRoute } from './core/store';
import { GameEngine } from './game/GameEngine';
import { AtelierPage } from './pages/AtelierPage';
import { JournalPage } from './pages/JournalPage';
import { StarChimesPage } from './pages/StarChimesPage';
import { WishSkyPage } from './pages/WishSkyPage';
import { UIController } from './ui/UIController';

const NAV_ITEMS: { route: PageRoute; kanji: string; label: string }[] = [
  { route: 'river', kanji: '河', label: 'River Drift' },
  { route: 'wishes', kanji: '願', label: 'Sky Wishes' },
  { route: 'chimes', kanji: '音', label: 'Star Chimes' },
  { route: 'atelier', kanji: '工', label: 'Atelier' },
  { route: 'journal', kanji: '栞', label: 'Keepsake' },
];

const appEl = document.getElementById('app');
if (!appEl) throw new Error('#app container missing');

// Build multipage shell containers (River Drift canvas mounts cleanly inside #river-page)
appEl.innerHTML = `
  <nav class="app-nav" id="app-nav" aria-label="Festival pages">
    ${NAV_ITEMS.map(
      (n) => `
        <button class="nav-link" data-route="${n.route}" title="${n.label}">
          <span class="nav-kanji">${n.kanji}</span>
          <span class="nav-text">${n.label}</span>
        </button>
      `,
    ).join('')}
    <div class="nav-petal-pill" id="nav-petals" title="Festival Petals earned across all experiences">🌸 0</div>
  </nav>

  <section id="river-page" class="page-layer">
    <canvas id="game-canvas" aria-label="Lantern Drift game river canvas"></canvas>
    <div id="ui-root"></div>
  </section>
  <section id="wishes-page" class="page-layer" hidden></section>
  <section id="chimes-page" class="page-layer" hidden></section>
  <section id="atelier-page" class="page-layer" hidden></section>
  <section id="journal-page" class="page-layer" hidden></section>
  <div id="toast-root"></div>
`;

const canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
const uiRoot = document.getElementById('ui-root')!;
const navPetals = document.getElementById('nav-petals')!;
const toastRoot = document.getElementById('toast-root')!;

let ui: UIController | null = null;
const engine = new GameEngine(canvas, (hudState) => {
  ui?.update(hudState);
});
ui = new UIController(uiRoot, engine);
engine.refreshHUD();

const audio = engine.getAudio();

// Lazily activate the other 4 ethereal pages sharing the same audio synthesizer & store
const wishPage = new WishSkyPage(document.getElementById('wishes-page')!, audio);
const chimesPage = new StarChimesPage(document.getElementById('chimes-page')!, audio);
const atelierPage = new AtelierPage(document.getElementById('atelier-page')!, audio);
const journalPage = new JournalPage(document.getElementById('journal-page')!, audio, (r) => navigate(r));

const layerEls: Record<PageRoute, HTMLElement> = {
  river: document.getElementById('river-page')!,
  wishes: document.getElementById('wishes-page')!,
  chimes: document.getElementById('chimes-page')!,
  atelier: document.getElementById('atelier-page')!,
  journal: document.getElementById('journal-page')!,
};

function navigate(route: PageRoute): void {
  const valid: PageRoute = route in layerEls ? route : 'river';
  if (window.location.hash !== `#/${valid}`) {
    window.location.hash = `#/${valid}`;
  }

  (Object.keys(layerEls) as PageRoute[]).forEach((key) => {
    layerEls[key].hidden = key !== valid;
  });

  engine.setActive(valid === 'river');
  wishPage.setActive(valid === 'wishes');
  chimesPage.setActive(valid === 'chimes');
  atelierPage.setActive(valid === 'atelier');
  journalPage.setActive(valid === 'journal');

  document.querySelectorAll<HTMLButtonElement>('#app-nav [data-route]').forEach((btn) => {
    btn.classList.toggle('is-active', btn.dataset.route === valid);
  });
}

document.querySelectorAll<HTMLButtonElement>('#app-nav [data-route]').forEach((btn) => {
  btn.addEventListener('click', () => {
    audio.unlock();
    audio.playChimeNote(5, 0.55);
    navigate(btn.dataset.route as PageRoute);
  });
});

// Sync Festival Petals counter live across all pages
const updatePetals = () => {
  navPetals.textContent = `🌸 ${festivalStore.get().petals}`;
};
updatePetals();
festivalStore.subscribe(updatePetals);

// Badge unlock glowing toast
festivalStore.onBadgeUnlock((badge) => {
  audio.playStageClear();
  const toast = document.createElement('div');
  toast.className = 'badge-toast';
  toast.innerHTML = `
    <span class="toast-icon">${badge.icon}</span>
    <div>
      <div class="toast-label">Keepsake Unlocked · ${badge.kanji}</div>
      <div class="toast-title">${badge.title}</div>
    </div>
  `;
  toastRoot.appendChild(toast);
  setTimeout(() => toast.remove(), 3800);
});

// Support hash deep-linking & browser back/forward
function resolveHashRoute(): PageRoute {
  const clean = window.location.hash.replace(/^#\/?/, '').trim() as PageRoute;
  return clean in layerEls ? clean : 'river';
}

window.addEventListener('hashchange', () => navigate(resolveHashRoute()));
navigate(resolveHashRoute());
