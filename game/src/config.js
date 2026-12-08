// Every tuning number, colour and team fact in one place. The playfield is a fixed
// 1280x720 logical area; the renderer scales it to the window, so no rule below
// depends on the screen size.

export const VIEW = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** A full match lasts two minutes of play. */
export const MATCH_SECONDS = 120;

/** Seconds the goal celebration holds the game before the next kick-off. */
export const GOAL_FREEZE = 2.6;

export const PITCH = {
  x: 80,
  y: 104,
  width: 1120,
  height: 506,
  goalDepth: 30,
  goalHalf: 72,
  boxDepth: 150,
  boxHalf: 150,
  sixYardDepth: 62,
  sixYardHalf: 88,
  centreRadius: 78,
  arcRadius: 92,
};

export const TEAMS = [
  {
    key: 'home',
    name: 'Nusa United',
    short: 'NUSA',
    kit: '#e63b2e',
    kitDark: '#a81f14',
    trim: '#ffffff',
    shorts: '#f5f0e6',
    attack: 1,
    goalX: PITCH.x + PITCH.width,
  },
  {
    key: 'away',
    name: 'Garuda FC',
    short: 'GAR',
    kit: '#2456d6',
    kitDark: '#123a8f',
    trim: '#ffd23e',
    shorts: '#101828',
    attack: -1,
    goalX: PITCH.x,
  },
];

/** Five-a-side roles, in formation order: keeper, two defenders, two forwards. */
export const ROLES = ['GK', 'DF', 'DF', 'FW', 'FW'];

/** Base (kick-off) spots as fractions of the pitch, from each team's own left. */
export const FORMATION = [
  { x: 0.06, y: 0.5 },
  { x: 0.28, y: 0.28 },
  { x: 0.28, y: 0.72 },
  { x: 0.58, y: 0.34 },
  { x: 0.58, y: 0.66 },
];

export const PLAYER = {
  radius: 14,
  walkSpeed: 215,
  sprintSpeed: 315,
  accel: 1500,
  dribbleSpeed: 185,
  tackleRange: 30,
  tackleCooldown: 0.9,
  passSpeed: 560,
  throughSpeed: 700,
  shotSpeed: 980,
  maxCharge: 1.0,
  // A carrier dribbles slower than a free runner: the ball is a commitment.
  dribbleCap: 215,
};

export const STAMINA = {
  max: 100,
  sprintDrain: 24,
  regenWalk: 9,
  regenIdle: 16,
  minToSprint: 12,
  tiredBelow: 28,
};

export const BALL = {
  radius: 8,
  friction: 1.35,
  stopSpeed: 12,
  gravity: 1500,
  maxZ: 120,
};

export const PALETTE = {
  backdrop: '#0d1f14',
  stand: '#14291c',
  grassA: '#2f9e44',
  grassB: '#2a8f3c',
  line: '#eef7ee',
  crowdDot: ['#f2c94c', '#e5534b', '#4fc3f7', '#f5f0e6', '#ff8a5c', '#b388eb'],
  panel: '#101a13',
  panelEdge: '#2c4636',
  text: '#f4f7f2',
  muted: '#a8bfae',
  gold: '#ffd23e',
  banner: '#ffd23e',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best result is kept between visits (this browser only). */
export const BEST_KEY = 'nusa-soccer.best';
