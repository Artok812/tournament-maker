/**
 * BRACKETEER - Global Constants & Configuration Registry
 * Single Source of Truth for bracket layout, node geometry, participant limits, and storage.
 */

const BRACKET_CONFIG = Object.freeze({
  DIMENSIONS: Object.freeze({
    MIN_WIDTH: 150,
    MAX_WIDTH: 400,
    DEFAULT_WIDTH: 150,
    MIN_HEIGHT: 80,
    MAX_HEIGHT: 250,
    DEFAULT_HEIGHT: 80,
  }),

  PARTICIPANTS: Object.freeze({
    MIN: 2,
    MAX: 64,
    DEFAULT: 8,
  }),

  LAYOUT: Object.freeze({
    // Horizontal orientations (LR, RL)
    ROUND_GAP_X: 80,
    PAIR_GAP_Y: 12,
    MATCH_GAP_Y: 32,

    // Vertical orientations (TB, BT)
    ROUND_GAP_Y: 70,
    PAIR_GAP_X: 14,
    MATCH_GAP_X: 28,

    // Champion Stage Box geometry
    CHAMPION_BOX_WIDTH: 210,
    CHAMPION_BOX_HEIGHT: 115,
    CHAMPION_OFFSET_X: 60,
    CHAMPION_OFFSET_Y: 55,
  }),

  DIRECTIONS: Object.freeze(['LR', 'TB', 'RL', 'BT']),

  SCORE_MODES: Object.freeze({
    HIGHER: 'higher',
    LOWER: 'lower',
  }),

  STORAGE: Object.freeze({
    KEY_V1: 'bracketeer_tournaments_v1',
    DEFAULT_TITLE: 'Championship 2026',
  }),

  TOAST: Object.freeze({
    DURATION_MS: 2800,
  }),
});

// Attach to window for global access across modules
if (typeof window !== 'undefined') {
  window.BRACKET_CONFIG = BRACKET_CONFIG;
}
