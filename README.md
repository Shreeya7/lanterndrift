# Lantern Drift — 灯籠流し

[![License: MIT](https://img.shields.io/badge/License-MIT-f5b962.svg)](./LICENSE)
[![Live Demo](https://img.shields.io/badge/Play%20Live-GitHub%20Pages-ffbe55.svg)](https://shreeya7.github.io/lanterndrift/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.8-3178c6.svg)](https://www.typescriptlang.org/)
[![Vite](https://img.shields.io/badge/Vite-6-646cff.svg)](https://vitejs.dev/)
[![CI & Deploy](https://img.shields.io/badge/CI-GitHub%20Pages-2ea44f.svg)](./.github/workflows/deploy.yml)

> **Play Live:** https://shreeya7.github.io/lanterndrift/  
> **Repository:** https://github.com/Shreeya7/lanterndrift

An ethereal, multi-page festival sanctuary & interactive 2D game inspired by **Japan's Tōrō Nagashi** (floating river wish lanterns), **Thailand's Yi Peng** (sky-rising lanterns), and **summer Fūrin wind chimes**.

Instead of a single arcade reskin, **Lantern Drift** weaves **five interconnected experiences** into one calm, luminous browser world — complete with custom vector-field river physics, flame-sharing resonance mechanics, interactive candle-to-lantern wish lighting, a pentatonic wind-chime rhythm mini-game, a draggable aesthetic shrine sandbox, and a persistent keepsake archive.

> Built solo for the **Festival-Based Game Development Challenge (Round 2 · 27 Dec 2026)**.

---

## Project Overview & Objectives

- **Objective:** Deliver an original, immediately playable, visually serene, and deeply tactile festival game running smoothly in any desktop or mobile browser with **zero broken external assets** and **instant load times**.
- **Uniqueness:** Rather than steering a single avatar or dodging lanes, players **sculpt living water currents** and **link floating paper lanterns into glowing harmony clusters** so they warm one another across cold mist and crosswinds. Players can then step onto a twilight shrine pier to **literally light and release their own glowing wishes**, compose starlight chords, and arrange movable festival decor.

---

## Festival Theme & Concept

**Lantern Drift** celebrates the shared human tradition of sending light and remembrance across water and night sky:

| Cultural Inspiration | How It Shapes Gameplay |
| :--- | :--- |
| **Tōrō Nagashi (Japan)** | Floating cedar-tray paper lanterns drift down a dark night river toward sacred vermilion **Torii Shrine Gates**. |
| **Yi Peng (Thailand)** | When 3+ lanterns link and arrive together, they lift off the water as **ascending sky lanterns** trailing golden embers. In **Sky Wishes**, players write personal wishes and release them into a persistent starry sky. |
| **Fūrin Wind Chimes (Japan)** | In **Star Chimes**, players catch descending fireflies against hanging glass/lantern chimes tuned to a traditional Japanese **Yo pentatonic scale**. |

---

## Features & The 5 Interactive Pages

A minimal frosted-glass navigation bar at the top lets players move seamlessly across all five pages via hash routing (`#/river`, `#/wishes`, `#/chimes`, `#/atelier`, `#/journal`) while sharing live **Web Audio** synthesis, **Festival Petals**, **unlocked keepsake badges**, and `localStorage` persistence.

### 1. 河 **River Drift** *(Core Strategy-Action Game)*
- **Current Painting:** Drag across the river to paint luminous silk flow ribbons onto a smooth 32×18 2D vector field (`FlowField`).
- **Flame-Sharing Resonance (Core Twist):** When 2+ lanterns drift within resonance range, golden silk threads link them together — **sharing warmth, resisting cold mist, playing pentatonic harp chords, and multiplying Shrine Gate scores**.
- **Golden Ripple (`Shift` / `Space` / Right-Click / Double-Tap):** Casts a golden shockwave ring that warms nearby lanterns, parts **Cold Mist Banks**, and calms **Shadow Vortices**.
- **Three Distinct Lantern Types:**
  - **Wish Lantern (Amber):** Classic warm paper lantern.
  - **Elder Hearth (Crimson):** Heavier lantern that radiates extra warmth to tethered neighbors.
  - **Jade Lotus (Teal):** Nimble blossom lantern that grants bonus score, restores Current Ink, and warms every lantern on the river upon arrival.
- **Dual Modes:**
  - **Festival Journey (4 Handcrafted Stages):** *I. Dawnbreak Stream*, *II. Whispering Mist*, *III. Monsoon Crosswinds*, and *IV. Moonlit Confluence*.
  - **Endless River:** Escalating procedural director cycling through 6 **Moon Phases** with dynamic hazards.

### 2. 願 **Sky Wishes** *(Interactive Wish Ceremony)*
- Choose and **drag your festival character** (*Traveler*, *Fox Spirit*, *Crane Maiden*, or *Shrine Cat*) along a lantern-lit pier.
- **Drag the glowing taper candle** onto the waiting paper lantern to ignite it with sparks and a warm bell chord.
- Pick a lantern style (*Golden Wish*, *Crimson Hearth*, *Jade Lotus*, *Sakura Dusk*), write a **glowing calligraphic wish** (or draw a poetic prompt), and **drag the lit lantern upward** (or click **Release to Sky**) to float it into the persistent starry sky.
- Click any floating sky lantern overhead to softly re-read its wish.

### 3. 音 **Star Chimes** *(Pentatonic Rhythm Mini-Game)*
- Catch descending firefly notes on five hanging lanterns using pointer/touch taps or keys `A S D F G` (`1–5`).
- Includes **3 melodies** (*Dawn Bamboo*, *River Moon*, *Starlight Festival*) plus **Zen Free Chime** mode.

### 4. 工 **Lantern Atelier** *(Movable Aesthetic Sandbox)*
- Drag, scale, rotate, light/dim, and arrange **10 glowing festival props** (Wish/Hearth/Lotus/Sakura lanterns, Mini Torii, Paper Crane, Wind Chime, Firefly Jar, Sakura Branch, Moonstone) and **glowing calligraphic word stamps** (*光 · Light*, *願 · Wish*, *夢 · Dream*, *和 · Peace*, *星 · Star*, *愛 · Warmth*, *希望 · Hope*).
- Click hanging **Wind Chimes** to hear them ring and sway.
- Switch between 4 atmospheric skies (*Midnight*, *Rose Dusk*, *Moon Jade*, *Golden Dawn*) and **export a crisp 1600×900 PNG wallpaper** of your scene.

### 5. 栞 **Shrine Keepsake** *(Journal & Badges)*
- Displays cumulative progress across all pages, a levitating **Glowing Wish Archive**, and **7 unlockable Festival Keepsake badges** with live toast notifications.

---

## Screenshots

| River Drift (`#/river`) | Sky Wishes (`#/wishes`) |
| :---: | :---: |
| ![Lantern Drift — River Drift Title Screen](./docs/screenshots/01-river-title.png) | ![Lantern Drift — Sky Wish Ceremony](./docs/screenshots/02-sky-wishes.png) |

| Star Chimes (`#/chimes`) | Lantern Atelier (`#/atelier`) |
| :---: | :---: |
| ![Lantern Drift — Star Chimes Mini-Game](./docs/screenshots/03-star-chimes.png) | ![Lantern Drift — Lantern Atelier Sandbox](./docs/screenshots/04-lantern-atelier.png) |

<p align="center">
  <img src="./docs/screenshots/05-shrine-keepsake.png" alt="Lantern Drift — Shrine Keepsake Journal" width="82%" />
  <br />
  <em>Shrine Keepsake Journal (<code>#/journal</code>) — Glowing Wish Archive, cumulative stats &amp; 7 unlockable badges</em>
</p>

---

## Documentation Index

- **[README.md](./README.md)** — Project overview, features, setup, controls, screenshots & deployment.
- **[docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md)** — Vector-field fluid flow, Union-Find Resonance graph, hazard physics & Web Audio synthesis.
- **[docs/GAME_DESIGN.md](./docs/GAME_DESIGN.md)** — Cultural festival inspirations, core gameplay loop, lantern balancing & visual direction.
- **[CONTRIBUTING.md](./CONTRIBUTING.md)** — Development workflow, strict TypeScript conventions & repository structure.
- **[CHANGELOG.md](./CHANGELOG.md)** — Version history (`1.0.0` release notes).
- **[LICENSE](./LICENSE)** — MIT License.

---

## Tech Stack & Tools

- **Language:** TypeScript 5.8 (strict mode enabled)
- **Bundler & Dev Server:** Vite 6
- **Rendering:** Native HTML5 Canvas 2D (additive glow blending, mirrored water reflections, dynamic vector-field ribbons, DPR-aware scaling) + CSS glassmorphism & luminous keyframe effects
- **Audio:** Zero-dependency **Web Audio API** procedural synthesizer (filtered brown-noise night river murmur, Yo pentatonic koto/chime notes, singing-bowl resonance pulse, candle ignite shimmer, ascending festival chords)
- **State & Routing:** Shared reactive `localStorage` store + lightweight hash router (`#/river`, `#/wishes`, `#/chimes`, `#/atelier`, `#/journal`)
- **Typography:** Google Fonts (`Cormorant Garamond` display serif & `Plus Jakarta Sans` UI sans)

---

## System Architecture & Project Structure

```mermaid
flowchart TD
    Main["src/main.ts<br/>Hash Router & App Shell"] --> Store["src/core/store.ts<br/>Reactive localStorage Store & Badges"]
    Main --> Audio["src/audio/AudioEngine.ts<br/>Procedural Web Audio Synthesizer"]

    Main --> River["GameEngine.ts (River Drift)"]
    Main --> Wishes["WishSkyPage.ts (Sky Wishes)"]
    Main --> Chimes["StarChimesPage.ts (Star Chimes)"]
    Main --> Atelier["AtelierPage.ts (Movable Sandbox)"]
    Main --> Journal["JournalPage.ts (Shrine Keepsake)"]

    River --> Flow["FlowField.ts"]
    River --> Lanterns["LanternSystem.ts<br/>Resonance Graph"]
    River --> Hazards["HazardSystem.ts<br/>Mist / Squalls / Vortices"]
    River --> Particles["ParticleSystem.ts"]
    River --> Renderer["Renderer.ts & lanternArt.ts"]
    River --> UI["UIController.ts"]

    River -.-> Store
    Wishes -.-> Store
    Chimes -.-> Store
    Atelier -.-> Store
    Journal -.-> Store
```

```text
lanterndrift/
├── .github/
│   └── workflows/
│       └── deploy.yml          # CI type-check, build & GitHub Pages deploy
├── index.html                  # App entry & metadata
├── package.json                # Scripts & minimal devDependencies (Vite + TS)
├── tsconfig.json               # Strict TypeScript compiler configuration
├── vite.config.ts              # Base './' config for universal static hosting
├── LICENSE                     # MIT License
├── README.md                   # Comprehensive project documentation
├── CONTRIBUTING.md             # Contributor workflow & coding conventions
├── CHANGELOG.md                # Semantic release history (v1.0.0)
├── docs/
│   ├── ARCHITECTURE.md         # Deeper technical breakdown of simulation systems
│   ├── GAME_DESIGN.md          # Theme, core loop, balancing & audio direction
│   └── screenshots/            # High-res 1280×800 captures of all 5 pages
└── src/
    ├── main.ts                 # Multipage hash router & shared service wiring
    ├── styles.css              # Core theme, River Drift HUD & modals
    ├── styles/
    │   └── pages.css           # Ethereal glow styling for all 5 pages & top nav
    ├── core/
    │   ├── types.ts            # Shared entity, stage & HUD TypeScript interfaces
    │   ├── constants.ts        # Tuned physics, flow field & palette constants
    │   ├── math.ts             # Clamping, easing, vector helpers & deterministic RNG
    │   └── store.ts            # Reactive localStorage persistence, wishes & badges
    ├── audio/
    │   └── AudioEngine.ts      # Procedural Web Audio river, chimes & bells
    ├── game/
    │   ├── stages.ts           # 4 handcrafted stages + Endless lantern generator
    │   ├── FlowField.ts        # 32×18 painted current vector field & silk ribbons
    │   ├── LanternSystem.ts    # Physics, warmth & Union-Find Resonance clustering
    │   ├── HazardSystem.ts     # Rocks, cold mist, wind squalls & shadow vortices
    │   ├── ParticleSystem.ts   # Ripples, embers, petals & sky-ascending lanterns
    │   └── GameEngine.ts       # Main River Drift loop, input & state machine
    ├── render/
    │   ├── Renderer.ts         # Layered full-bleed Canvas 2D night-river renderer
    │   └── lanternArt.ts       # Procedural lanterns, reflections, Torii & rocks
    ├── pages/
    │   ├── WishSkyPage.ts      # Interactive candle-lighting & floating sky wishes
    │   ├── StarChimesPage.ts   # Pentatonic firefly rhythm game & Free Play
    │   ├── AtelierPage.ts      # Draggable props, glowing words & PNG export
    │   └── JournalPage.ts      # Wish archive, keepsake badges & progress summary
    └── ui/
        └── UIController.ts     # Minimal HUD & modal overlays for River Drift
```

See [docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md) for mathematical details on the Union-Find Resonance graph, bilinear flow sampling, and procedural audio synthesis.

---

## Installation, Setup & Running Locally

### Prerequisites
- **Node.js** v18+ (tested on v24)
- **npm** v9+

### Commands

```bash
# 1. Clone the repository
git clone https://github.com/Shreeya7/lanterndrift.git
cd lanterndrift

# 2. Install dependencies
npm install

# 3. Start local development server
npm run dev

# 4. Type-check & build for production
npm run build

# 5. Preview the production bundle locally
npm run preview
```

---

## Controls Quick Reference

| Experience | Action | Control |
| :--- | :--- | :--- |
| **River Drift** | Paint silk currents | Click/touch & drag across the river |
| **River Drift** | Cast Golden Ripple | `Shift`, `Space`, Right-Click, Double-Tap, or HUD button |
| **River Drift** | Pause / Restart / Mute | `Esc` or `P` / `R` / `M` |
| **Sky Wishes** | Move character / Light / Release | Drag character, taper candle, or lit lantern upward |
| **Star Chimes** | Ring hanging lanterns | Keys `A S D F G` (`1–5`) or tap/click lanes |
| **Atelier** | Arrange shrine scene | Drag any item, use bottom bar to light/scale/rotate/delete |

---

## Deployment

`vite.config.ts` uses `base: './'`, and navigation uses hash URLs (`#/...`), so the compiled `dist/` directory deploys cleanly with zero server rewrite rules on:
- **Vercel:** Import repo → Framework: `Vite` → Build: `npm run build` → Output: `dist`
- **Netlify:** Build: `npm run build` → Publish directory: `dist`
- **GitHub Pages:** Deploy `dist/` via GitHub Actions or `gh-pages` branch

---

## Credits & References

- **Visuals & Shaders:** 100% original procedural Canvas 2D and CSS lighting — no third-party sprite packs or copyrighted images.
- **Audio:** 100% procedurally synthesized in real time using the browser **Web Audio API** (Yo pentatonic scale: D, E, G, A, B).
- **Fonts:** *Cormorant Garamond* and *Plus Jakarta Sans* via Google Fonts.
- **Cultural References:** Inspired by Japan's **Tōrō Nagashi** floating lantern ceremony, Thailand's **Yi Peng** sky lantern festival, and **Fūrin** summer wind chimes.
- **Tooling:** Built with TypeScript, Vite, and AI-assisted development workflow.

---

## License

Released under the [MIT License](./LICENSE).
