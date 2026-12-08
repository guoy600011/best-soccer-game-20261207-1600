// Ball and body physics for Street Strikers.
// One job: move the ball and the players, bounce the ball off the boards,
// let it cross the line only through the goal mouth, and resolve every
// touch — dribble, tackle, pass and shot. No decisions live here; the AI
// and the player ask this module to do things, it says what happened.

import { PITCH, GOAL, PLAYER, BALL } from './config.js';

const goalTop = () => PITCH.y + (PITCH.height - GOAL.mouth) / 2;
const goalBottom = () => PITCH.y + (PITCH.height + GOAL.mouth) / 2;
const inMouth = (y) => y > goalTop() && y < goalBottom();

export function createBall() {
  return {
    x: PITCH.x + PITCH.width / 2,
    y: PITCH.y + PITCH.height / 2,
    vx: 0,
    vy: 0,
    z: 0, // fake height: a hard shot rises, then falls back to the grass
    vz: 0,
    owner: null, // the player currently dribbling it, or null when loose
    lastTouch: null,
  };
}

// Keep a player inside the pitch (goalkeepers may step a little behind
// their line, inside the goal mouth's depth).
export function clampToPitch(p, isGoalkeeper) {
  const pad = PLAYER.radius;
  const give = isGoalkeeper ? GOAL.depth : 0;
  p.x = Math.max(PITCH.x - give + pad * 0.4, Math.min(PITCH.x + PITCH.width + give - pad * 0.4, p.x));
  p.y = Math.max(PITCH.y + pad, Math.min(PITCH.y + PITCH.height - pad, p.y));
}

export function stepBall(ball, dt, onEvent) {
  if (ball.owner) return; // a dribbled ball moves with its owner's feet
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  const damp = Math.pow(BALL.friction, dt * 60);
  ball.vx *= damp;
  ball.vy *= damp;
  if (Math.hypot(ball.vx, ball.vy) < 6) { ball.vx = 0; ball.vy = 0; }

  // Fake height: rises while vz carries it, gravity pulls it back down.
  if (ball.z > 0 || ball.vz !== 0) {
    ball.z += ball.vz * dt;
    ball.vz -= 260 * dt;
    if (ball.z <= 0) { ball.z = 0; ball.vz = 0; }
  }

  const r = BALL.radius;
  const top = PITCH.y;
  const bottom = PITCH.y + PITCH.height;
  const left = PITCH.x;
  const right = PITCH.x + PITCH.width;

  // Top and bottom boards always bounce.
  if (ball.y < top + r) { ball.y = top + r; ball.vy = Math.abs(ball.vy) * BALL.wallBounce; onEvent('bounce'); }
  if (ball.y > bottom - r) { ball.y = bottom - r; ball.vy = -Math.abs(ball.vy) * BALL.wallBounce; onEvent('bounce'); }

  // Left and right: the goal mouth is open; the boards beside it bounce.
  if (ball.x < left + r) {
    if (inMouth(ball.y) && ball.z < 26) {
      onEvent('goal-away'); // crossed the home line: the away team scores
    } else {
      ball.x = left + r;
      ball.vx = Math.abs(ball.vx) * BALL.wallBounce;
      onEvent('bounce');
    }
  }
  if (ball.x > right - r) {
    if (inMouth(ball.y) && ball.z < 26) {
      onEvent('goal-home');
    } else {
      ball.x = right - r;
      ball.vx = -Math.abs(ball.vx) * BALL.wallBounce;
      onEvent('bounce');
    }
  }
}

export function dist(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

// A loose ball close enough to a player's feet is theirs to dribble.
export function tryCollect(ball, player) {
  if (ball.owner) return false;
  if (ball.z > 30) return false; // a ball flying over your head is not yours
  if (dist(ball, player) < PLAYER.radius + BALL.radius + 6) {
    ball.owner = player;
    ball.lastTouch = player;
    ball.vx = 0;
    ball.vy = 0;
    ball.z = 0;
    ball.vz = 0;
    return true;
  }
  return false;
}

// The carrier's opponent, close behind and quick enough, can poke it loose.
export function tryTackle(ball, tackler) {
  if (!ball.owner || ball.owner.team === tackler.team) return false;
  if (dist(ball, tackler) > PLAYER.tackleRange) return false;
  if (tackler.stamina < 12) return false;
  tackler.stamina -= 12;
  ball.owner = null;
  ball.lastTouch = tackler;
  const dx = ball.x - tackler.x;
  const dy = ball.y - tackler.y;
  const len = Math.hypot(dx, dy) || 1;
  ball.vx = (dx / len) * 260;
  ball.vy = (dy / len) * 260;
  return true;
}

export function passBall(ball, from, to, onEvent) {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const len = Math.hypot(dx, dy) || 1;
  ball.owner = null;
  ball.lastTouch = from;
  ball.vx = (dx / len) * BALL.passSpeed;
  ball.vy = (dy / len) * BALL.passSpeed;
  ball.z = 0;
  ball.vz = 0;
  // Nudge the ball ahead of the passer so it does not re-stick instantly.
  ball.x = from.x + (dx / len) * (PLAYER.radius + BALL.radius + 4);
  ball.y = from.y + (dy / len) * (PLAYER.radius + BALL.radius + 4);
  onEvent('pass');
}

export function shootBall(ball, from, dirX, dirY, power, onEvent) {
  const len = Math.hypot(dirX, dirY) || 1;
  const speed = BALL.shotMin + (BALL.shotMax - BALL.shotMin) * power;
  ball.owner = null;
  ball.lastTouch = from;
  ball.vx = (dirX / len) * speed;
  ball.vy = (dirY / len) * speed;
  ball.z = 2;
  ball.vz = 120 + power * 160; // a charged shot climbs, then drops
  onEvent('shoot', power);
}

// Keep two outfield bodies from overlapping; goalkeepers hold their ground.
export function separatePlayers(players) {
  for (let i = 0; i < players.length; i += 1) {
    for (let j = i + 1; j < players.length; j += 1) {
      const a = players[i];
      const b = players[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      const min = PLAYER.radius * 2 - 2;
      if (d > 0 && d < min) {
        const push = (min - d) / 2;
        const nx = dx / d;
        const ny = dy / d;
        a.x -= nx * push;
        a.y -= ny * push;
        b.x += nx * push;
        b.y += ny * push;
      }
    }
  }
}
