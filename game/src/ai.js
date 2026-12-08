// Team intelligence for Street Strikers.
// One job: decide where every player who is NOT under the human's control
// runs to, and when the AI shoots or passes. The human's player is skipped
// entirely — this module never touches it.

import { PITCH, GOAL, PLAYER, FORMATION } from './config.js';
import { dist, tryTackle, passBall, shootBall } from './physics.js';

// Which way is this team attacking? Home attacks right; away attacks left.
export function attackDir(teamKey) {
  return teamKey === 'home' ? 1 : -1;
}

function baseSpot(player, ball) {
  const f = FORMATION[player.slot];
  const dir = attackDir(player.team);
  // Spots are stored from the team's own goal; flip them for the away team.
  const fx = player.team === 'home' ? f.x : 1 - f.x;
  let x = PITCH.x + fx * PITCH.width;
  let y = PITCH.y + f.y * PITCH.height;
  // The whole shape leans toward the ball, so the team plays as a unit
  // instead of standing on painted spots while the game happens elsewhere.
  const lean = 0.22;
  x += (ball.x - (PITCH.x + PITCH.width / 2)) * lean * (player.role === 'GK' ? 0.2 : 1);
  y += (ball.y - (PITCH.y + PITCH.height / 2)) * lean * 0.7;
  return { x, y };
}

function moveToward(player, tx, ty, dt, speedScale = 1) {
  const dx = tx - player.x;
  const dy = ty - player.y;
  const d = Math.hypot(dx, dy);
  if (d < 3) return;
  const speed = PLAYER.walkSpeed * speedScale;
  const step = Math.min(d, speed * dt);
  player.x += (dx / d) * step;
  player.y += (dy / d) * step;
  player.faceX = dx / d;
  player.faceY = dy / d;
}

function nearestOpponent(player, players) {
  let best = null;
  let bestD = Infinity;
  for (const p of players) {
    if (p.team === player.team) continue;
    const d = dist(player, p);
    if (d < bestD) { bestD = d; best = p; }
  }
  return best;
}

function goalCenter(teamKey) {
  // The goal this team is attacking.
  return teamKey === 'home'
    ? { x: PITCH.x + PITCH.width, y: PITCH.y + PITCH.height / 2 }
    : { x: PITCH.x, y: PITCH.y + PITCH.height / 2 };
}

export function bestPassTarget(player, players, ball) {
  // The teammate furthest upfield who is not tightly marked, weighted
  // toward the one the passer is already facing.
  let best = null;
  let bestScore = -Infinity;
  const dir = attackDir(player.team);
  for (const mate of players) {
    if (mate.team !== player.team || mate === player) continue;
    const forward = (mate.x - player.x) * dir;
    const foe = nearestOpponent(mate, players);
    const markDist = foe ? dist(mate, foe) : 999;
    const facing = (mate.x - player.x) * player.faceX + (mate.y - player.y) * player.faceY;
    const score = forward * 0.9 + Math.min(markDist, 220) * 0.8 + facing * 0.4;
    if (score > bestScore) { bestScore = score; best = mate; }
  }
  return best;
}

// One AI tick for a single player. `human` is the controlled player object
// (skipped); `events` is the same onEvent the physics uses.
export function stepAI(player, game, dt) {
  const { players, ball, human } = game;
  if (player === human) return;
  const ballOwnedByUs = ball.owner && ball.owner.team === player.team;
  const ballOwnedByThem = ball.owner && ball.owner.team !== player.team;
  const dir = attackDir(player.team);
  const myGoalX = player.team === 'home' ? PITCH.x : PITCH.x + PITCH.width;
  const theirGoal = goalCenter(player.team);

  if (player.role === 'GK') {
    // Track the ball along the line; dive out when a shot is coming in.
    const guardX = myGoalX + (player.team === 'home' ? 26 : -26);
    let ty = PITCH.y + PITCH.height / 2 + (ball.y - (PITCH.y + PITCH.height / 2)) * 0.42;
    ty = Math.max(PITCH.y + 60, Math.min(PITCH.y + PITCH.height - 60, ty));
    let tx = guardX;
    const shotComing = !ball.owner && Math.abs(ball.vx) > 420
      && Math.sign(ball.vx) === (player.team === 'home' ? -1 : 1)
      && Math.abs(ball.x - myGoalX) < 380;
    if (shotComing) { tx = ball.x; ty = ball.y; }
    moveToward(player, tx, ty, dt, shotComing ? 1.35 : 0.9);
    return;
  }

  if (ball.owner === player) {
    // I have it: dribble upfield, shoot when the goal is in range and the
    // angle is decent, otherwise pass to a freer teammate.
    const gx = theirGoal.x - player.x;
    const gy = theirGoal.y - player.y;
    const goalDist = Math.hypot(gx, gy);
    const foe = nearestOpponent(player, players);
    const pressure = foe ? dist(player, foe) : 999;
    const mate = bestPassTarget(player, players, ball);
    const shootRange = 330;
    if (goalDist < shootRange && pressure > 55) {
      const power = Math.min(1, 0.45 + (1 - goalDist / shootRange) * 0.55);
      shootBall(ball, player, gx, gy, power, game.onEvent);
      return;
    }
    if (pressure < 42 && mate && Math.random() < 0.5) {
      passBall(ball, player, mate, game.onEvent);
      return;
    }
    // Dribble: upfield, steering around the nearest opponent.
    let tx = player.x + dir * 160;
    let ty = player.y + (theirGoal.y - player.y) * 0.25;
    if (foe && pressure < 90) {
      const away = Math.sign(player.y - foe.y) || 1;
      ty = player.y + away * 130;
    }
    moveToward(player, tx, ty, dt, 0.92);
    player.shootCooldown = 0;
    return;
  }

  if (ballOwnedByUs) {
    // A teammate has it: make a run — push upfield into space, or drop
    // into the gap for a pass.
    const spot = baseSpot(player, ball);
    const forwardPush = 130;
    const tx = spot.x + dir * forwardPush * (player.role === 'FW' ? 1 : 0.5);
    const ty = spot.y;
    moveToward(player, tx, ty, dt, 0.95);
    return;
  }

  if (ballOwnedByThem) {
    // They have it: the nearest two press the carrier, the rest fall back
    // goal-side between the ball and our goal.
    const carrier = ball.owner;
    const myD = dist(player, carrier);
    let nearest = true;
    for (const mate of players) {
      if (mate.team === player.team && mate !== player && mate.role !== 'GK' && dist(mate, carrier) < myD) {
        nearest = false;
        break;
      }
    }
    if (nearest) {
      moveToward(player, carrier.x, carrier.y, dt, 1.08);
      tryTackle(ball, player);
    } else {
      const gx = myGoalX;
      const tx = carrier.x + (gx - carrier.x) * 0.35;
      const ty = carrier.y + ((PITCH.y + PITCH.height / 2) - carrier.y) * 0.35;
      moveToward(player, tx, ty, dt, 0.85);
    }
    return;
  }

  // Loose ball: the closest player on each side chases it; the rest hold.
  let closest = true;
  for (const mate of players) {
    if (mate.team === player.team && mate !== player && mate.role !== 'GK' && dist(mate, ball) < dist(player, ball)) {
      closest = false;
      break;
    }
  }
  if (closest) {
    moveToward(player, ball.x, ball.y, dt, 1.05);
  } else {
    const spot = baseSpot(player, ball);
    moveToward(player, spot.x, spot.y, dt, 0.8);
  }
}
