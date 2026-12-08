// All drawing for Street Strikers, on one canvas.
// One job: take the game state and paint it — pitch, stands, crowd,
// players, ball, scoreboard and banners. It never changes the state.

import { VIEW, PITCH, GOAL, MATCH_SECONDS, CROWD } from './config.js';

const fmtClock = (seconds) => {
  const s = Math.max(0, Math.ceil(seconds));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
};

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawCrowd(ctx, state, t) {
  // Four stands of dots around the pitch; on a goal they jump.
  const excited = state.phase === 'goal' ? 1 : 0;
  const jump = (x, y, i) => {
    const wobble = Math.sin(t * 3 + i * 1.7) * 1.5;
    const lift = excited ? Math.abs(Math.sin(t * 9 + i)) * 7 : 0;
    ctx.fillStyle = CROWD.colors[i % CROWD.colors.length];
    ctx.beginPath();
    ctx.arc(x, y + wobble - lift, 4.5, 0, Math.PI * 2);
    ctx.fill();
  };
  let i = 0;
  // Top and bottom stands.
  for (let x = 60; x < VIEW.width - 40; x += CROWD.gap) {
    for (let r = 0; r < CROWD.rows; r += 1) {
      jump(x, 26 + r * 20, i);
      i += 1;
      jump(x, VIEW.height - 18 - r * 20, i);
      i += 1;
    }
  }
  // Left and right stands (skip the goal mouths so the nets stay visible).
  for (let y = 130; y < VIEW.height - 110; y += CROWD.gap) {
    for (let r = 0; r < CROWD.rows; r += 1) {
      jump(30 + r * 20, y, i);
      i += 1;
      jump(VIEW.width - 22 - r * 20, y, i);
      i += 1;
    }
  }
}

function drawPitch(ctx) {
  const { x, y, width: w, height: h } = PITCH;
  // Mowing stripes.
  for (let s = 0; s < 10; s += 1) {
    ctx.fillStyle = s % 2 === 0 ? '#3f9e4d' : '#379145';
    ctx.fillRect(x + (w / 10) * s, y, w / 10, h);
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 2.5;
  ctx.strokeRect(x, y, w, h);
  // Halfway line and centre circle.
  ctx.beginPath();
  ctx.moveTo(x + w / 2, y);
  ctx.lineTo(x + w / 2, y + h);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x + w / 2, y + h / 2, 62, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(x + w / 2, y + h / 2, 4, 0, Math.PI * 2);
  ctx.fill();
  // Boxes and penalty spots, both ends.
  for (const side of [0, 1]) {
    const gx = side === 0 ? x : x + w;
    const dir = side === 0 ? 1 : -1;
    ctx.strokeRect(Math.min(gx, gx + dir * 150), y + 90, 150, h - 180);
    ctx.strokeRect(Math.min(gx, gx + dir * 62), y + 165, 62, h - 330);
    ctx.beginPath();
    ctx.arc(gx + dir * 105, y + h / 2, 4, 0, Math.PI * 2);
    ctx.fill();
    // Corner arcs, all four corners.
    for (const cy of [y, y + h]) {
      ctx.beginPath();
      ctx.arc(gx, cy, 12, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  // Goals: white posts and a net mesh behind the line.
  const goalTop = y + (h - GOAL.mouth) / 2;
  const goalBottom = y + (h + GOAL.mouth) / 2;
  for (const side of [0, 1]) {
    const gx = side === 0 ? x : x + w;
    const nx = side === 0 ? gx - GOAL.depth : gx;
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillRect(Math.min(nx, gx), goalTop, GOAL.depth, GOAL.mouth);
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 1;
    for (let gy = goalTop; gy <= goalBottom; gy += 12) {
      ctx.beginPath();
      ctx.moveTo(Math.min(nx, gx), gy);
      ctx.lineTo(Math.max(nx, gx), gy);
      ctx.stroke();
    }
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(gx, goalTop);
    ctx.lineTo(gx, goalBottom);
    ctx.stroke();
  }
}

function drawPlayer(ctx, p, isHuman, t) {
  // Shadow, then a kit circle with a number, a head, and a direction tick.
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath();
  ctx.ellipse(p.x + 2, p.y + 12, 13, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  const bob = p.moving ? Math.sin(t * 14 + p.slot * 2) * 1.5 : 0;
  ctx.fillStyle = p.kit;
  ctx.beginPath();
  ctx.arc(p.x, p.y + bob, 15, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = p.kitTrim;
  ctx.lineWidth = 2;
  ctx.stroke();
  // Head.
  ctx.fillStyle = p.skin;
  ctx.beginPath();
  ctx.arc(p.x, p.y - 4 + bob, 7, 0, Math.PI * 2);
  ctx.fill();
  // Shirt number.
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 11px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(p.number), p.x, p.y + 4 + bob);
  // Facing tick.
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(p.x, p.y + bob);
  ctx.lineTo(p.x + p.faceX * 19, p.y + bob + p.faceY * 19);
  ctx.stroke();
  // The human's player wears a ring; the ball carrier gets a small marker.
  if (isHuman) {
    ctx.strokeStyle = '#ffd23f';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(p.x, p.y + bob, 21, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#ffd23f';
    ctx.beginPath();
    ctx.moveTo(p.x, p.y - 30 + bob);
    ctx.lineTo(p.x - 6, p.y - 39 + bob);
    ctx.lineTo(p.x + 6, p.y - 39 + bob);
    ctx.closePath();
    ctx.fill();
  }
  // Stamina ring under a tired player.
  if (p.stamina < 35 && p.role !== 'GK') {
    ctx.strokeStyle = 'rgba(255,210,63,0.9)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(p.x, p.y + bob, 18, -Math.PI / 2, -Math.PI / 2 + (Math.PI * 2 * p.stamina) / 100);
    ctx.stroke();
  }
}

function drawBall(ctx, ball) {
  // A dribbled ball rides at its owner's feet; a loose ball is where it is.
  const bx = ball.owner ? ball.owner.x + ball.owner.faceX * 26 : ball.x;
  const by = ball.owner ? ball.owner.y + ball.owner.faceY * 26 : ball.y;
  const lift = ball.z || 0;
  // Shadow stays on the grass; the ball lifts off it.
  const shrink = Math.max(0.55, 1 - lift / 90);
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(bx + 2, by + 8, 9 * shrink, 4 * shrink, 0, 0, Math.PI * 2);
  ctx.fill();
  const y = by - lift;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(bx, y, BALL_RADIUS, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#222222';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  // Classic pentagon patches, rotated by the ball's roll.
  ctx.fillStyle = '#222222';
  const roll = (ball.roll || 0) % (Math.PI * 2);
  for (let k = 0; k < 5; k += 1) {
    const a = roll + (k * Math.PI * 2) / 5;
    ctx.beginPath();
    ctx.arc(bx + Math.cos(a) * 5, y + Math.sin(a) * 5, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.beginPath();
  ctx.arc(bx, y, 2.4, 0, Math.PI * 2);
  ctx.fill();
}

const BALL_RADIUS = 9;

function drawScoreboard(ctx, state) {
  const { home, away } = state.score;
  const bar = { x: 330, y: 8, w: 620, h: 52 };
  ctx.fillStyle = 'rgba(12,18,32,0.92)';
  roundRect(ctx, bar.x, bar.y, bar.w, bar.h, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 19px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('HARBOR BLUES', bar.x + 18, bar.y + 19);
  ctx.textAlign = 'right';
  ctx.fillText('EMBER REDS', bar.x + bar.w - 18, bar.y + 19);
  // Kit chips.
  ctx.fillStyle = '#2b6fe0';
  roundRect(ctx, bar.x + 18, bar.y + 32, 54, 10, 5);
  ctx.fill();
  ctx.fillStyle = '#d92b2b';
  roundRect(ctx, bar.x + bar.w - 72, bar.y + 32, 54, 10, 5);
  ctx.fill();
  // Score, big in the middle.
  ctx.textAlign = 'center';
  ctx.font = 'bold 30px sans-serif';
  ctx.fillText(`${home}  –  ${away}`, bar.x + bar.w / 2, bar.y + 21);
  // Clock and the direction of play: one way all match, home attacks right.
  ctx.font = 'bold 15px sans-serif';
  ctx.fillStyle = '#ffd23f';
  ctx.fillText(`${fmtClock(state.clock)}   ▶  HARBOR CUP · 2:00`, bar.x + bar.w / 2, bar.y + 44);
  // Match title, top-left, on its own dark pill so the crowd reads behind it.
  ctx.fillStyle = 'rgba(12,18,32,0.85)';
  roundRect(ctx, 14, 8, 252, 52, 10);
  ctx.fill();
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 17px sans-serif';
  ctx.fillText('STREET STRIKERS', 24, 24);
  ctx.fillStyle = 'rgba(255,255,255,0.65)';
  ctx.font = '13px sans-serif';
  ctx.fillText('Harbor Cup · 5 v 5 · 2:00', 24, 45);
}

function drawHud(ctx, state) {
  const p = state.human;
  if (!p || state.phase === 'menu' || state.phase === 'fulltime') return;
  const x = 24;
  const y = VIEW.height - 58;
  // Stamina bar.
  ctx.fillStyle = 'rgba(12,18,32,0.85)';
  roundRect(ctx, x, y, 220, 34, 8);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 12px sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(`YOU · #${p.number} ${p.role}`, x + 10, y + 10);
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  roundRect(ctx, x + 10, y + 20, 200, 8, 4);
  ctx.fill();
  ctx.fillStyle = p.stamina > 35 ? '#37d67a' : '#ffd23f';
  roundRect(ctx, x + 10, y + 20, 200 * (p.stamina / 100), 8, 4);
  ctx.fill();
  // Shot charge bar, only while charging.
  if (state.charging > 0) {
    const cx = VIEW.width / 2 - 110;
    const cy = VIEW.height - 46;
    ctx.fillStyle = 'rgba(12,18,32,0.85)';
    roundRect(ctx, cx, cy, 220, 22, 8);
    ctx.fill();
    ctx.fillStyle = state.charging > 0.75 ? '#ff5a3c' : '#ffd23f';
    roundRect(ctx, cx + 4, cy + 4, 212 * state.charging, 14, 6);
    ctx.fill();
    // The label sits on its own pill so the crowd never fights it.
    ctx.font = 'bold 12px sans-serif';
    const label = 'SHOT POWER — release X to shoot';
    const labelW = ctx.measureText(label).width;
    ctx.fillStyle = 'rgba(12,18,32,0.85)';
    roundRect(ctx, VIEW.width / 2 - labelW / 2 - 8, cy - 30, labelW + 16, 20, 8);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.fillText(label, VIEW.width / 2, cy - 20);
  }
  // Controls, bottom-right, on a dark pill so the crowd never fights it.
  const help = 'WASD move · Shift sprint · Space pass · hold X shoot · click a teammate to pass · P pause · M mute';
  ctx.font = '13px sans-serif';
  const helpW = ctx.measureText(help).width;
  ctx.fillStyle = 'rgba(12,18,32,0.85)';
  roundRect(ctx, VIEW.width - 24 - helpW - 16, VIEW.height - 30, helpW + 16, 22, 8);
  ctx.fill();
  ctx.textAlign = 'right';
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.fillText(help, VIEW.width - 24, VIEW.height - 16);
}

function drawBanner(ctx, state, t) {
  if (state.phase === 'goal') {
    const pulse = 1 + Math.sin(t * 6) * 0.04;
    ctx.save();
    ctx.translate(VIEW.width / 2, 300);
    ctx.scale(pulse, pulse);
    ctx.fillStyle = 'rgba(12,18,32,0.82)';
    roundRect(ctx, -260, -52, 520, 104, 16);
    ctx.fill();
    ctx.strokeStyle = '#ffd23f';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = '#ffd23f';
    ctx.font = 'bold 56px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('GOAL!', 0, -8);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 19px sans-serif';
    ctx.fillText(state.goalText || '', 0, 30);
    ctx.restore();
  }
  if (state.phase === 'menu') {
    ctx.fillStyle = 'rgba(8,12,24,0.72)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 64px sans-serif';
    ctx.fillText('STREET STRIKERS', VIEW.width / 2, 250);
    ctx.fillStyle = '#ffd23f';
    ctx.font = 'bold 26px sans-serif';
    ctx.fillText('HARBOR CUP · 5 v 5 STREET SOCCER', VIEW.width / 2, 305);
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.font = '19px sans-serif';
    ctx.fillText('Harbor Blues vs Ember Reds — two minutes, most goals wins.', VIEW.width / 2, 350);
    ctx.fillText('WASD / arrows to move · Shift to sprint · Space to pass · hold X to shoot', VIEW.width / 2, 382);
    ctx.fillText('Click a teammate to pass to them. First to the final whistle takes the cup.', VIEW.width / 2, 410);
    ctx.fillStyle = '#ffd23f';
    ctx.font = 'bold 22px sans-serif';
    ctx.fillText('Press ENTER or click to kick off', VIEW.width / 2, 470);
  }
  if (state.phase === 'fulltime') {
    ctx.fillStyle = 'rgba(8,12,24,0.78)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    const { home, away } = state.score;
    const result = home > away ? 'HARBOR BLUES WIN THE CUP!' : away > home ? 'EMBER REDS TAKE IT.' : 'A DEAD-HEAT DRAW.';
    ctx.fillStyle = '#ffd23f';
    ctx.font = 'bold 30px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('FULL TIME', VIEW.width / 2, 250);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 58px sans-serif';
    ctx.fillText(`${home}  –  ${away}`, VIEW.width / 2, 320);
    ctx.font = 'bold 26px sans-serif';
    ctx.fillText(result, VIEW.width / 2, 385);
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.font = '18px sans-serif';
    ctx.fillText(`Shots ${state.stats.shotsHome} – ${state.stats.shotsAway} · Passes ${state.stats.passes}`, VIEW.width / 2, 430);
    ctx.fillStyle = '#ffd23f';
    ctx.font = 'bold 20px sans-serif';
    ctx.fillText('Press R for a rematch', VIEW.width / 2, 480);
  }
  if (state.phase === 'paused') {
    ctx.fillStyle = 'rgba(8,12,24,0.6)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 44px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('PAUSED', VIEW.width / 2, VIEW.height / 2 - 10);
    ctx.font = '18px sans-serif';
    ctx.fillText('Press P to resume', VIEW.width / 2, VIEW.height / 2 + 34);
  }
}

function drawConfetti(ctx, state) {
  if (state.phase !== 'goal') return;
  const pieces = state.confetti || [];
  for (const c of pieces) {
    ctx.fillStyle = c.color;
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.rotate(c.rot);
    ctx.fillRect(-4, -2, 8, 4);
    ctx.restore();
  }
}

export function render(ctx, state, t) {
  // Backdrop: dark surround, then stands, pitch, bodies, overlays.
  ctx.fillStyle = '#101827';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  drawCrowd(ctx, state, t);
  drawPitch(ctx);
  for (const p of state.players) drawPlayer(ctx, p, p === state.human, t);
  drawBall(ctx, state.ball);
  drawConfetti(ctx, state);
  drawScoreboard(ctx, state);
  drawHud(ctx, state);
  drawBanner(ctx, state, t);
}
