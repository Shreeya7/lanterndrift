/**
 * Logical world coordinate dimensions.
 * The renderer maps this cleanly onto any viewport aspect ratio with responsive
 * full-bleed water margins so the gameplay arena is identical across devices.
 */
export const WORLD_WIDTH = 1280;
export const WORLD_HEIGHT = 720;

/** Playable river band within the world height */
export const RIVER_TOP = 112;
export const RIVER_BOTTOM = 636;
export const RIVER_HEIGHT = RIVER_BOTTOM - RIVER_TOP;

/** Flow field grid resolution */
export const FLOW_COLS = 32;
export const FLOW_ROWS = 18;
export const FLOW_CELL_W = WORLD_WIDTH / FLOW_COLS;
export const FLOW_CELL_H = WORLD_HEIGHT / FLOW_ROWS;
export const FLOW_DECAY = 0.72; // Exponential decay rate per second
export const FLOW_MAX_FORCE = 250;
export const FLOW_BRUSH_RADIUS = 104;

/** Player resources */
export const INK_MAX = 100;
export const INK_REGEN_RATE = 24;
export const INK_DRAW_COST_PER_PX = 0.085;
export const RIPPLE_COOLDOWN = 4.2;
export const RIPPLE_MAX_RADIUS = 235;
export const RIPPLE_WARMTH_BOOST = 28;

/** Lantern physics & flame-sharing resonance */
export const RESONANCE_RANGE = 148;
export const LANTERN_MAX_SPEED = 245;
export const LANTERN_DAMPING = 0.92;
export const LANTERN_SOFT_REPULSION_DIST = 46;
export const LANTERN_BASE_RADIUS = 19;
export const LANTERN_ELDER_RADIUS = 24;
export const LANTERN_LOTUS_RADIUS = 17;

/** Visual palette (Tōrō Nagashi night river + warm candlelight) */
export const PALETTE = {
  nightDeep: '#060c18',
  moonGold: '#ffeec6',
  moonHalo: 'rgba(255, 232, 180, 0.24)',
  inkSilver: '#c8d6eb',
  silkGold: '#f7d996',
  amber: '#ffbe55',
  amberDeep: '#ff8a36',
  vermilion: '#eb5340',
  lotusJade: '#5ee6c5',
  lotusDeep: '#1d8a7a',
  mistBlue: '#5678a8',
  vortexIndigo: '#1c1138',
  toriiRed: '#b83c33',
  toriiHighlight: '#e36a52',
  woodDark: '#26140c',
  woodMid: '#4f2b1a',
};

/** Moon phase labels for Endless Festival mode */
export const MOON_PHASES = [
  { name: 'New Moon Calm', skyTop: '#060c18', skyBottom: '#0f2238', riverTop: '#09182b', riverBottom: '#0d263e' },
  { name: 'Waxing Lanterns', skyTop: '#081020', skyBottom: '#152942', riverTop: '#0b1c30', riverBottom: '#11304a' },
  { name: 'Full Moon Tide', skyTop: '#0b1428', skyBottom: '#1c3252', riverTop: '#0d2138', riverBottom: '#163957' },
  { name: 'Misty Equinox', skyTop: '#07111e', skyBottom: '#142a3d', riverTop: '#0a1c2b', riverBottom: '#122f42' },
  { name: 'Monsoon Eclipse', skyTop: '#09091a', skyBottom: '#1e1b38', riverTop: '#0c1228', riverBottom: '#1b1d3b' },
  { name: 'Golden Dawn', skyTop: '#16132b', skyBottom: '#3c2538', riverTop: '#131d33', riverBottom: '#262b46' },
] as const;

export const STORAGE_KEY = 'lantern_drift_save_v1';
