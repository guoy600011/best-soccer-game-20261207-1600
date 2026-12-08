// Street Strikers: Harbor Cup — the game itself.
// One job: own the match state, run the loop, and wire input, physics,
// AI, sound and rendering together. The rules live in the modules; this
// file only decides when each of them runs.

import { VIEW, PITCH, GOAL, PLAYER, BALL, TEAMS, ROLES, FORMATION, MATCH_SECONDS, GOAL_PAUSE_SECONDS, KICKOFF_PAUSE_SECONDS } from './config.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { createBall, stepBall, tryCollect, tryTackle, passBall, shootBall, separatePlayers, clampToPitch, dist } from './physics.js';
import { stepAI, attackDir, bestPassTarget } from './ai.js';
import { render } from './render.js';
import { applyShot } from './shots.js';

const canvas = document.getElementById('game');
canvas.width = VIEW.width;
canvas.height = VIEW.height;
const ctx = canvas.getContext('2d');

const input = createInput(canvas);
const audio = createAudio();

let playerNumber = 0;
function makePlayer(team, slot) {
  const t = TEAMS[team];
  const numbers = team === 'home' ? [1, 2, 3, 8, 9] : [1, 4, 5, 6, 10];
  playerNumber += 1;
  return {
    id: playerNumber,
    team,
    role: ROLES[slot],
    slot,
    number: numbers[slot],
    x: 0,
    y: 0,
    faceX: team === 'home' ? 1 : -1,
    faceY: 0,
    stamina: PLAYER.staminaMax,
    moving: false,
    kit: t.kit,
    kitTrim: t.kitTrim,
    skin: t.skin[slot],
    tackleCooldown: 0,
  };
}

function createState() {
  const players = [];
  for (let slot = 0; slot < 5; slot += 1) players.push(makePlayer('home', slot));
  for (let slot = 0; slot < 5; slot += 1) players.push(makePlayer('away', slot));
  const state = {
    phase: 'menu',
    clock: MATCH_SECONDS,
    score: { home: 0, away: 0 },
    players,
    ball: createBall(),
    human: players[4], // the home forward, until the match picks otherwise
    charging: 0,
    chargeWasHeld: false,
    goalText: '',
    confetti: [],
    stats: { shotsHome: 0, shotsAway: 0, passes: 0 },
    goalTimer: 0,
    kickoffTimer: 0,
    pausedFrom: null,
    t: 0,
  };
  placeForKickoff(state, 'home');
  return state;
}

function placeForKickoff(state, kickingTeam) {
  for (const p of state.players) {
    const f = FORMATION[p.slot];
    const fx = p.team === 'home' ? f.x : 1 - f.x;
    p.x = PITCH.x + fx * PITCH.width;
    p.y = PITCH.y + f.y * PITCH.height;
    p.faceX = p.team === 'home' ? 1 : -1;
    p.faceY = 0;
    p.moving = false;
    p.stamina = PLAYER.staminaMax;
  }
  const kicker = state.players.find((p) => p.team === kickingTeam && p.role === 'FW');
  kicker.x = PITCH.x + PITCH.width / 2 - attackDir(kickingTeam) * 26;
  kicker.y = PITCH.y + PITCH.height / 2;
  state.ball.x = PITCH.x + PITCH.width / 2;
  state.ball.y = PITCH.y + PITCH.height / 2;
  state.ball.vx = 0;
  state.ball.vy = 0;
  state.ball.z = 0;
  state.ball.vz = 0;
  state.ball.owner = kicker;
  state.ball.lastTouch = kicker;
  state.human = kicker.team === 'home' ? kicker : state.players[4];
}

function nearestHomeToBall(state) {
  let best = null;
  let bestD = Infinity;
  for (const p of state.players) {
    if (p.team !== 'home' || p.role === 'GK') continue;
    const d = dist(p, state.ball);
    if (d < bestD) { bestD = d; best = p; }
  }
  return best;
}

function pickHuman(state) {
  const ball = state.ball;
  if (ball.owner && ball.owner.team === 'home') {
    state.human = ball.owner;
  } else if (ball.owner && ball.owner.team === 'away') {
    state.human = nearestHomeToBall(state);
  } else if (!ball.owner) {
    state.human = nearestHomeToBall(state);
  }
}

function humanShootAim(state) {
  // Aim at the goal mouth; holding up/down while charging picks a post.
  const goalX = PITCH.x + PITCH.width;
  const goalY = PITCH.y + PITCH.height / 2;
  const mv = input.moveVector();
  const aimY = goalY + mv.y * (GOAL.mouth / 2 - 14);
  return { x: goalX - state.human.x, y: aimY - state.human.y };
}

function stepHuman(state, dt) {
  const p = state.human;
  const ball = state.ball;
  const mv = input.moveVector();
  const wantSprint = input.sprinting() && p.stamina > 1 && (mv.x !== 0 || mv.y !== 0);
  const speed = wantSprint ? PLAYER.sprintSpeed : PLAYER.walkSpeed;
  p.x += mv.x * speed * dt;
  p.y += mv.y * speed * dt;
  p.moving = mv.x !== 0 || mv.y !== 0;
  if (p.moving) {
    p.faceX = mv.x !== 0 ? mv.x : p.faceX;
    p.faceY = mv.y;
  }
  if (wantSprint) p.stamina = Math.max(0, p.stamina - PLAYER.sprintDrain * dt);
  else p.stamina = Math.min(PLAYER.staminaMax, p.stamina + PLAYER.staminaRegen * dt);
  clampToPitch(p, false);

  // The ball rides at the carrier's feet.
  if (ball.owner === p) {
    ball.x = p.x + p.faceX * (PLAYER.radius + BALL.radius + 2);
    ball.y = p.y + p.faceY * (PLAYER.radius + BALL.radius + 2);
    ball.roll = (ball.roll || 0) + speed * dt * 0.06;
  }

  // Pass: Space, or a click on a teammate.
  if (ball.owner === p) {
    let target = null;
    if (input.passPressed()) target = bestPassTarget(p, state.players, ball);
    if (input.mouse.clicked) {
      for (const mate of state.players) {
        if (mate.team === 'home' && mate !== p && dist(input.mouse, mate) < 30) {
          target = mate;
          break;
        }
      }
    }
    if (target) {
      passBall(ball, p, target, onEvent);
      state.stats.passes += 1;
      audio.pass();
    }
  }

  // Shoot: hold X to charge, release to let fly.
  const held = input.shootHeld();
  if (ball.owner === p && held) {
    state.charging = Math.min(1, state.charging + dt / BALL.chargeSeconds);
  }
  if (ball.owner !== p) state.charging = 0;
  if (ball.owner === p && state.chargeWasHeld && !held && state.charging > 0.08) {
    const aim = humanShootAim(state);
    shootBall(ball, p, aim.x, aim.y, state.charging, onEvent);
    state.stats.shotsHome += 1;
    audio.kick(state.charging);
    state.charging = 0;
  } else if (!held) {
    state.charging = 0;
  }
  state.chargeWasHeld = held;

  // Tackle: brush the carrier and the ball pops loose.
  p.tackleCooldown = Math.max(0, p.tackleCooldown - dt);
  if (ball.owner && ball.owner.team === 'away' && p.tackleCooldown <= 0) {
    if (tryTackle(ball, p)) {
      p.tackleCooldown = 0.6;
      audio.kick(0.3);
    }
  }
}

function onEvent(name, power) {
  const state = current;
  if (name === 'goal-home' || name === 'goal-away') {
    const homeScored = name === 'goal-home';
    state.score[homeScored ? 'home' : 'away'] += 1;
    const scorer = state.ball.lastTouch;
    state.goalText = scorer
      ? `${scorer.team === 'home' ? 'Harbor Blues' : 'Ember Reds'} — #${scorer.number} finishes it!`
      : 'A scrappy one, but it counts!';
    state.phase = 'goal';
    state.goalTimer = GOAL_PAUSE_SECONDS;
    seedConfetti(state);
    audio.goalCheer();
    audio.whistle(1);
    state.ball.owner = null;
    state.ball.vx = 0;
    state.ball.vy = 0;
  } else if (name === 'shoot') {
    if (state.ball.lastTouch && state.ball.lastTouch.team === 'away') state.stats.shotsAway += 1;
  } else if (name === 'bounce') {
    audio.bounce();
  } else if (name === 'pass') {
    // counted by the passer
  }
}

function seedConfetti(state) {
  const colors = ['#ffd23f', '#2b6fe0', '#d92b2b', '#37d67a', '#ffffff'];
  state.confetti = [];
  for (let i = 0; i < 110; i += 1) {
    state.confetti.push({
      x: PITCH.x + PITCH.width / 2 + (Math.random() - 0.5) * 560,
      y: 130 + Math.random() * 160,
      rot: Math.random() * Math.PI,
      color: colors[i % colors.length],
    });
  }
}

function stepPlay(state, dt) {
  state.clock -= dt;
  if (state.clock <= 0) {
    state.clock = 0;
    state.phase = 'fulltime';
    state.ball.owner = null;
    audio.fullTime();
    return;
  }
  pickHuman(state);
  stepHuman(state, dt);
  for (const p of state.players) {
    if (p !== state.human) stepAI(p, { players: state.players, ball: state.ball, human: state.human, onEvent }, dt);
    clampToPitch(p, p.role === 'GK');
  }
  // Loose-ball collection, nearest first.
  if (!state.ball.owner) {
    const sorted = [...state.players].sort((a, b) => dist(a, state.ball) - dist(b, state.ball));
    for (const p of sorted) {
      if (tryCollect(state.ball, p)) {
        audio.kick(0.15);
        break;
      }
    }
  }
  stepBall(state.ball, dt, onEvent);
  separatePlayers(state.players);
  // Ball roll for the renderer's patches.
  if (!state.ball.owner) {
    const sp = Math.hypot(state.ball.vx, state.ball.vy);
    state.ball.roll = (state.ball.roll || 0) + sp * dt * 0.02;
  }
  // Confetti settles.
  for (const c of state.confetti) c.y += 12 * dt;
}

let current = createState();

function step(state, dt) {
  state.t += dt;
  if (input.mutePressed()) audio.toggleMute();
  if (input.pausePressed() && (state.phase === 'play' || state.phase === 'paused')) {
    state.phase = state.phase === 'play' ? 'paused' : 'play';
    audio.click();
  }
  if (state.phase === 'menu') {
    if (input.restartPressed() || input.mouse.clicked) {
      audio.unlock();
      audio.startCrowdBed();
      audio.whistle(1);
      state.phase = 'kickoff';
      state.kickoffTimer = KICKOFF_PAUSE_SECONDS;
      placeForKickoff(state, 'home');
    }
    return;
  }
  if (state.phase === 'paused') return;
  if (state.phase === 'kickoff') {
    state.kickoffTimer -= dt;
    if (state.kickoffTimer <= 0) state.phase = 'play';
    return;
  }
  if (state.phase === 'goal') {
    state.goalTimer -= dt;
    for (const c of state.confetti) c.y += 26 * dt;
    if (state.goalTimer <= 0) {
      // The team that conceded kicks off.
      const conceded = state.ball.lastTouch && state.ball.lastTouch.team === 'home' ? 'away' : 'home';
      placeForKickoff(state, conceded);
      state.phase = 'kickoff';
      state.kickoffTimer = KICKOFF_PAUSE_SECONDS;
    }
    return;
  }
  if (state.phase === 'fulltime') {
    if (input.restartPressed()) {
      const fresh = createState();
      Object.assign(state, fresh);
      state.phase = 'kickoff';
      state.kickoffTimer = KICKOFF_PAUSE_SECONDS;
      audio.whistle(1);
    }
    return;
  }
  if (state.phase === 'play') stepPlay(state, dt);
}

// A staged screenshot (?shot=...) freezes the game on one honest frame.
const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
let shotStaged = false;
if (shotName) {
  applyShot(current, shotName);
  shotStaged = true;
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(1 / 30, (now - last) / 1000 || 0.016);
  last = now;
  if (!shotStaged) step(current, dt);
  render(ctx, current, current.t);
  input.endFrame();
  if (shotStaged && !window.__shotReady) {
    window.__shotReady = true;
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
