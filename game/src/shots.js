// Staged states for the entry's screenshots.
// One job: pose the game for a still frame — kickoff, live play, a goal,
// full time — so the screenshots are real renders of real game code, not
// mock-ups. The sim is frozen while a shot is staged; ?shot= picks one.

import { PITCH, FORMATION } from './config.js';

function placeFormation(state) {
  for (const p of state.players) {
    const f = FORMATION[p.slot];
    const fx = p.team === 'home' ? f.x : 1 - f.x;
    p.x = PITCH.x + fx * PITCH.width;
    p.y = PITCH.y + f.y * PITCH.height;
    p.faceX = p.team === 'home' ? 1 : -1;
    p.faceY = 0;
    p.moving = false;
    p.stamina = 100;
  }
  state.ball.x = PITCH.x + PITCH.width / 2;
  state.ball.y = PITCH.y + PITCH.height / 2;
  state.ball.vx = 0;
  state.ball.vy = 0;
  state.ball.z = 0;
  state.ball.vz = 0;
  state.ball.owner = null;
}

function findPlayer(state, team, role) {
  return state.players.find((p) => p.team === team && p.role === role);
}

function seedConfetti(state, cx, cy) {
  const colors = ['#ffd23f', '#2b6fe0', '#d92b2b', '#37d67a', '#ffffff'];
  state.confetti = [];
  for (let i = 0; i < 90; i += 1) {
    state.confetti.push({
      x: cx + (Math.random() - 0.5) * 500,
      y: cy + (Math.random() - 0.5) * 160,
      rot: Math.random() * Math.PI,
      color: colors[i % colors.length],
    });
  }
}

export const SHOT_NAMES = ['cover', 'goal', 'kickoff', 'fulltime'];

export function applyShot(state, name) {
  placeFormation(state);
  state.charging = 0;
  state.goalText = '';
  state.confetti = [];

  if (name === 'kickoff') {
    state.phase = 'play';
    state.clock = 120;
    state.half = 1;
    state.score = { home: 0, away: 0 };
    state.stats = { shotsHome: 0, shotsAway: 0, passes: 0 };
    // The home forward stands over the ball at the centre spot.
    const kicker = findPlayer(state, 'home', 'FW');
    kicker.x = PITCH.x + PITCH.width / 2 - 26;
    kicker.y = PITCH.y + PITCH.height / 2;
    kicker.faceX = 1;
    kicker.faceY = 0;
    state.ball.owner = kicker;
    state.human = kicker;
    return;
  }

  if (name === 'cover') {
    // Mid-match, 1–0, the Blues' number 9 driving at the Ember goal with
    // the defence closing in — the game's busiest honest moment.
    state.phase = 'play';
    state.clock = 83;
    state.half = 1;
    state.score = { home: 1, away: 0 };
    state.stats = { shotsHome: 5, shotsAway: 3, passes: 18 };
    const fw = findPlayer(state, 'home', 'FW');
    fw.x = 950;
    fw.y = 300;
    fw.faceX = 1;
    fw.faceY = 0.1;
    fw.moving = true;
    state.ball.owner = fw;
    state.human = fw;
    const mf = findPlayer(state, 'home', 'MF');
    mf.x = 800;
    mf.y = 420;
    mf.moving = true;
    const df = findPlayer(state, 'away', 'DF');
    df.x = 1000;
    df.y = 330;
    df.faceX = -1;
    const df2 = state.players.find((p) => p.team === 'away' && p.role === 'DF' && p !== df);
    df2.x = 960;
    df2.y = 240;
    const gk = findPlayer(state, 'away', 'GK');
    gk.x = PITCH.x + PITCH.width - 30;
    gk.y = 330;
    const awayFw = findPlayer(state, 'away', 'FW');
    awayFw.x = 620;
    awayFw.y = 480;
    state.charging = 0.55;
    return;
  }

  if (name === 'goal') {
    // The ball is in the net, the banner is up and the crowd is jumping.
    state.phase = 'goal';
    state.clock = 47;
    state.half = 2;
    state.score = { home: 2, away: 0 };
    state.stats = { shotsHome: 8, shotsAway: 4, passes: 31 };
    state.goalText = 'Harbor Blues — #9 finishes the move!';
    state.ball.x = PITCH.x + PITCH.width - 8;
    state.ball.y = PITCH.y + PITCH.height / 2 - 18;
    state.ball.z = 6;
    state.ball.vx = 0;
    state.ball.vy = 0;
    const fw = findPlayer(state, 'home', 'FW');
    fw.x = 980;
    fw.y = 300;
    fw.faceX = 1;
    fw.faceY = -0.3;
    fw.moving = true;
    const mf = findPlayer(state, 'home', 'MF');
    mf.x = 860;
    mf.y = 430;
    mf.moving = true;
    const gk = findPlayer(state, 'away', 'GK');
    gk.x = PITCH.x + PITCH.width - 44;
    gk.y = PITCH.y + PITCH.height / 2 + 52;
    seedConfetti(state, PITCH.x + PITCH.width / 2, 300);
    return;
  }

  if (name === 'fulltime') {
    state.phase = 'fulltime';
    state.clock = 0;
    state.half = 2;
    state.score = { home: 3, away: 2 };
    state.stats = { shotsHome: 12, shotsAway: 9, passes: 47 };
    return;
  }

  // Unknown ?shot=: plain kickoff.
  state.phase = 'play';
  state.clock = 120;
  state.half = 1;
  state.score = { home: 0, away: 0 };
}
