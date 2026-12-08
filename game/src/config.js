// Street Strikers: Harbor Cup — tuning and constants.
// One job: every number the rest of the game agrees on lives here, so a
// balance change is a one-line edit and never a hunt through the sim.

export const VIEW = { width: 1280, height: 720 };

// The pitch sits inside the stands; the scoreboard bar is above it.
export const PITCH = { x: 120, y: 110, width: 1040, height: 500 };
export const GOAL = { depth: 26, mouth: 150 };

export const MATCH_SECONDS = 120;
export const GOAL_PAUSE_SECONDS = 3.0;
export const KICKOFF_PAUSE_SECONDS = 1.2;

export const PLAYER = {
  radius: 15,
  walkSpeed: 235,
  sprintSpeed: 325,
  accel: 1500,
  staminaMax: 100,
  sprintDrain: 34,
  staminaRegen: 16,
  tackleRange: 30,
  dribbleStick: 26,
};

export const BALL = {
  radius: 9,
  friction: 0.62, // per-second velocity retention factor, applied exponentially
  wallBounce: 0.62,
  passSpeed: 560,
  shotMin: 520,
  shotMax: 980,
  chargeSeconds: 0.9,
  maxRise: 34, // fake height (pixels) a full-power shot reaches at its peak
};

export const TEAMS = {
  home: {
    key: 'home',
    name: 'Harbor Blues',
    short: 'HAR',
    kit: '#2b6fe0',
    kitTrim: '#bcd6ff',
    skin: ['#f2c89b', '#e8b083', '#c98d5f', '#8a5a34', '#f2c89b'],
  },
  away: {
    key: 'away',
    name: 'Ember Reds',
    short: 'EMB',
    kit: '#d92b2b',
    kitTrim: '#ffc4c4',
    skin: ['#f2c89b', '#c98d5f', '#e8b083', '#8a5a34', '#f2c89b'],
  },
};

// Home attacks right in the first half; the arrow on the scoreboard flips
// at half time so the reader always knows which way is which.
export const ROLES = ['GK', 'DF', 'DF', 'MF', 'FW'];

// Base spots (fractions of pitch width/height, from the team's own goal).
// GK at 0.05, defenders ~0.3, midfielder 0.5, forward 0.72.
export const FORMATION = [
  { x: 0.05, y: 0.5 },
  { x: 0.3, y: 0.28 },
  { x: 0.3, y: 0.72 },
  { x: 0.52, y: 0.5 },
  { x: 0.72, y: 0.5 },
];

export const CROWD = {
  rows: 3,
  gap: 26,
  colors: ['#e8e4d8', '#d8d2c0', '#c9bfa5', '#f0ead8', '#b9ac8d'],
};
