# Technical Architecture — Lantern Drift

This document expands on the core engineering systems powering **Lantern Drift**.

## 1. Fixed-Arena Responsive Coordinate System (`src/render/Renderer.ts`)
- All River Drift simulation runs in a deterministic logical space of **1280 × 720** (`RIVER_TOP = 112`, `RIVER_BOTTOM = 636`).
- On resize, the renderer computes a uniform `scale = Math.min(viewW / 1280, viewH / 720)` and centers the arena while painting the night-sky and river gradients edge-to-edge across the entire viewport — preventing letterboxing on ultrawide, laptop, or mobile screens.
- Pointer events are converted back to world coordinates via `screenToWorld(clientX, clientY)` so drag strokes align precisely under the cursor at every DPI and aspect ratio.

## 2. Painted Current Vector Field (`src/game/FlowField.ts`)
- A **32 × 18** float32 vector grid (`vx`, `vy`) stores player-painted river currents.
- Drag segments inject directional impulses with a radial falloff kernel `pow(1 - d / R, 1.45)`.
- Every frame, currents decay exponentially (`exp(-0.72 * dt)`) and lanterns query the field with **bilinear interpolation** for silky, jitter-free steering.
- Matching visual **silk flow ribbons** store point age, taper via `sin(π * i / n)`, and render directional chevrons.

## 3. Flame-Sharing Resonance Graph (`src/game/LanternSystem.ts`)
- Each frame, lanterns within `RESONANCE_RANGE = 148 px` are connected using a **Disjoint Set Union (Union-Find)** structure with path compression.
- Connected component sizes drive:
  1. **Warmth Shielding:** Solitary lanterns cool at `100%`; linked clusters reduce drain down to `28%`.
  2. **Thermal Transfer:** Adjacent lanterns equalize warmth ratios, and **Elder Hearth** lanterns actively inject `+6.2/s` warmth into linked allies.
  3. **Score Multiplier & Wish Ascent:** Delivering a cluster of size `k` awards `1 + (k - 1) × 0.75×` score; clusters of `3+` trigger ascending Yi Peng sky-lantern bursts.
  4. **Audio Feedback:** Newly created edges trigger pentatonic harp plucks with cooldown throttling so clusters sound musical instead of noisy.

## 4. Hazard Interaction Model (`src/game/HazardSystem.ts`)
- **Rocks:** Soft overlap resolution + tangential sliding velocity so lanterns glide around mossy stone islands without snapping or getting trapped.
- **Mist Banks:** Elliptical chill zones with sinusoidal vertical drift; player-cast **Golden Ripples** temporarily raise `dispersed` (up to `1.0`), reducing chill by up to `85%`.
- **Crosswind Squalls:** Periodic cycles (`idle → telegraph → active`), always previewed with translucent directional wind streaks before force engages.
- **Shadow Vortices:** Combined inward pull + perpendicular swirl force (`0.62 * radial + 0.78 * tangential`). Harmony clusters naturally resist vortex pull better than solitary lanterns.

## 5. Procedural Web Audio Engine (`src/audio/AudioEngine.ts`)
- Unlocks safely inside the first user pointer/key event.
- Uses a looping filtered brown-noise buffer modulated by a `0.14 Hz` LFO for soft night-river ambience.
- All musical events sample the **Japanese Yo pentatonic scale** (`D4 E4 G4 A4 B4 D5 E5 G5 A5 B5`) so random resonance links, candle ignitions, wish releases, and wind chimes *always* sound consonant together.

## 6. Shared Multipage State (`src/core/store.ts`)
- One centralized reactive singleton backed by `localStorage` (`lantern_drift_save_v1`).
- Persists high scores, stage stars, cumulative lanterns guided, **released wishes**, **Atelier room layout & sky mood**, selected pier character, **Star Chimes** records, **Festival Petals**, and **7 Keepsake badges**.
- Hash-based routing (`#/river`, `#/wishes`, `#/chimes`, `#/atelier`, `#/journal`) keeps deployment static and zero-config across GitHub Pages, Vercel, and Netlify.
