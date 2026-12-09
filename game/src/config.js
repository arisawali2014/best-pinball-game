// Every tuning number and colour for Comet Lane Pinball in one place. The playfield is a
// fixed 1280x720 logical area; the renderer scales it to the window, so no rule below
// depends on the screen size.
export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

export const GRAVITY = 1500;
export const BALL = { radius: 11, restitution: 0.55 };

export const BALLS_PER_GAME = 3;
/** Seconds of ball-save grace on ball 1: a drain in this window returns the ball. */
export const BALL_SAVE_SECONDS = 10;

/** Plunger: hold Space to charge, release to launch. Power oscillates 0..1. */
export const PLUNGER = {
  x: 1040,
  restY: 678,
  minSpeed: 750,
  maxSpeed: 2050,
  /** A release inside this power window is a skill shot. */
  skillLow: 0.72,
  skillHigh: 0.86,
  skillPoints: 1000,
};

export const FLIPPER = {
  length: 80,
  radius: 12,
  leftPivot: { x: 555, y: 625 },
  rightPivot: { x: 725, y: 625 },
  /** Rest/active angles in radians (screen coords, y down). */
  leftRest: (30 * Math.PI) / 180,
  leftActive: (-32 * Math.PI) / 180,
  rightRest: (150 * Math.PI) / 180,
  rightActive: (212 * Math.PI) / 180,
  upSpeed: 22,
  downSpeed: 12,
  kick: 260,
};

export const SCORES = {
  bumper: 100,
  sling: 50,
  lane: 150,
  spinner: 100,
  ramp: 500,
  target: 150,
  jackpot: 5000,
  allTargets: 2500,
  multiballJackpot: 5000,
};

/** Combo: consecutive feature hits inside this window grow the multiplier. */
export const COMBO_WINDOW = 2.5;
/** Multiplier = 1 + floor(combo / 4), capped here. */
export const MAX_MULTIPLIER = 5;

export const PALETTE = {
  backdrop: '#070512',
  table: '#14102e',
  tableEdge: '#2b1f5e',
  wall: '#22e6ff',
  wallGlow: '#00b3ff',
  bumper: '#ff2e88',
  bumperLit: '#ff7ab8',
  sling: '#ffb020',
  lane: '#39ff88',
  laneLit: '#8dffc4',
  ramp: '#b26bff',
  spinner: '#ffe14d',
  target: '#ff5a3c',
  flipper: '#ff9f1c',
  flipperEdge: '#ffd166',
  ball: '#ffffff',
  text: '#f4f6ff',
  muted: '#8b93b8',
  panel: '#0d0a24',
  gold: '#ffd166',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score and the top-5 table are kept between visits (this browser only). */
export const BEST_KEY = 'comet-lane-pinball.best';
export const SCORES_KEY = 'comet-lane-pinball.scores';
