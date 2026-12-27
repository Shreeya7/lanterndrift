# Contributing to Lantern Drift

Thank you for checking out **Lantern Drift**! While this project was originally built solo for the **Festival-Based Game Development Challenge (Round 2 · 27 Dec 2026)**, suggestions and bug reports are always welcome after the competition closes.

## Development Workflow

1. **Install dependencies:**
   ```bash
   npm install
   ```
2. **Run local dev server:**
   ```bash
   npm run dev
   ```
3. **Type-check and build before committing:**
   ```bash
   npm run build
   ```

## Code Conventions
- **TypeScript Strict Mode:** Keep `strict`, `noUnusedLocals`, and `noUnusedParameters` green at all times (`npm run typecheck`).
- **Zero External Media Assets:** Prefer procedural Canvas 2D rendering, CSS illumination, and Web Audio synthesis to keep the bundle fast and self-contained.
- **Modular Folders:**
  - `src/core/` — Shared types, constants, math helpers, and reactive `localStorage` store.
  - `src/audio/` — Procedural Web Audio synthesis.
  - `src/game/` — Fixed-arena simulation systems.
  - `src/render/` — Canvas 2D rendering layers.
  - `src/pages/` — Standalone interactive sanctuary pages.
  - `src/ui/` — Minimal DOM HUD and overlays.

## License
By contributing, you agree that your contributions will be licensed under the [MIT License](./LICENSE).
