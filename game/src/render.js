// Everything the eye sees: the stands and crowd, the marked pitch, the
// goals and nets, the players in readable kits, the ball with its shadow
// and trail, the scoreboard and clock, and the title and full-time
// screens. Pure canvas drawing, no images.
import { COLORS, CROWD, PHYSICS, PITCH, TEAMS, VIEW } from './config.js';
import { clamp } from './rng.js';
import { PHASE, clockText, matchResultText } from './match.js';
import { ballSpeed } from './ball.js';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawStands(ctx, match, time) {
  ctx.fillStyle = COLORS.standRoof;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  // Roof boards with the fixture name.
  ctx.fillStyle = '#0f141d';
  ctx.fillRect(0, 0, VIEW.width, 56);
  ctx.fillStyle = '#e8eef7';
  ctx.font = '700 22px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('STADIUM KICK  •  PELITA FC  vs  OMBAK UNITED', VIEW.width / 2, 24);
  ctx.fillStyle = '#94a3b8';
  ctx.font = '500 13px system-ui, sans-serif';
  ctx.fillText('An original 5-a-side football game  •  First to 5 goals or 2 minutes wins the day', VIEW.width / 2, 44);
  drawCrowdBand(ctx, match, CROWD.topY, PITCH.y - 14, time);
  drawCrowdBand(ctx, match, CROWD.bottomY, VIEW.height - 8, time);
}

function drawCrowdBand(ctx, match, y0, y1, time) {
  const energy = match.crowdEnergy;
  const palette = ['#f87171', '#fbbf24', '#34d399', '#60a5fa', '#f472b6', '#e2e8f0', '#facc15'];
  let index = 0;
  for (let y = y0; y < y1; y += CROWD.dotGap) {
    for (let x = 24; x < VIEW.width - 24; x += CROWD.dotGap) {
      const seed = index * 2.39;
      const jump = energy > 0.6 ? Math.abs(Math.sin(time * 6 + seed)) * 7 * energy : 0;
      ctx.fillStyle = palette[index % palette.length];
      ctx.beginPath();
      ctx.arc(x + Math.sin(seed) * 2, y - jump, 3.4, 0, Math.PI * 2);
      ctx.fill();
      index += 1;
    }
  }
}

function drawPitch(ctx) {
  const { x, y, width, height } = PITCH;
  // Mowing stripes.
  const stripes = 12;
  for (let i = 0; i < stripes; i += 1) {
    ctx.fillStyle = i % 2 === 0 ? COLORS.grassLight : COLORS.grassDark;
    ctx.fillRect(x + (width / stripes) * i, y, width / stripes + 1, height);
  }
  ctx.strokeStyle = COLORS.line;
  ctx.lineWidth = PITCH.lineWidth;
  ctx.strokeRect(x, y, width, height);
  // Halfway line and centre circle.
  ctx.beginPath();
  ctx.moveTo(x + width / 2, y);
  ctx.lineTo(x + width / 2, y + height);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x + width / 2, y + height / 2, 74, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = COLORS.line;
  ctx.beginPath();
  ctx.arc(x + width / 2, y + height / 2, 4, 0, Math.PI * 2);
  ctx.fill();
  // Penalty boxes, six-yard boxes and arcs, both ends.
  for (const side of [0, 1]) {
    const left = side === 0;
    const bx = left ? x : x + width - 190;
    const sx = left ? x : x + width - 84;
    ctx.strokeRect(bx, y + height / 2 - 150, 190, 300);
    ctx.strokeRect(sx, y + height / 2 - 84, 84, 168);
    ctx.beginPath();
    ctx.arc(left ? x + 132 : x + width - 132, y + height / 2, 64, left ? -Math.PI / 3.4 : Math.PI - Math.PI / 3.4, left ? Math.PI / 3.4 : Math.PI + Math.PI / 3.4);
    ctx.stroke();
    // Penalty spot and corner arcs (quarter arcs, hugging each corner).
    ctx.beginPath();
    ctx.arc(left ? x + 132 : x + width - 132, y + height / 2, 4, 0, Math.PI * 2);
    ctx.fill();
    const corners = [
      { cx: x, cy: y, a0: 0, a1: Math.PI / 2 },
      { cx: x + width, cy: y, a0: Math.PI / 2, a1: Math.PI },
      { cx: x, cy: y + height, a0: -Math.PI / 2, a1: 0 },
      { cx: x + width, cy: y + height, a0: Math.PI, a1: Math.PI * 1.5 },
    ];
    for (const corner of corners) {
      ctx.beginPath();
      ctx.arc(corner.cx, corner.cy, 14, corner.a0, corner.a1);
      ctx.stroke();
    }
  }
}

function drawGoal(ctx, side) {
  const { x, y, width, height } = PITCH;
  const left = side === 0;
  const gx = left ? x - PITCH.goalDepth : x + width;
  const gy = y + height / 2 - PITCH.goalWidth / 2;
  // Net, drawn as a fine grid.
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.fillRect(gx, gy, PITCH.goalDepth, PITCH.goalWidth);
  ctx.strokeStyle = 'rgba(255,255,255,0.45)';
  ctx.lineWidth = 1;
  for (let i = 0; i <= PITCH.goalDepth; i += 6) {
    ctx.beginPath();
    ctx.moveTo(gx + i, gy);
    ctx.lineTo(gx + i, gy + PITCH.goalWidth);
    ctx.stroke();
  }
  for (let i = 0; i <= PITCH.goalWidth; i += 6) {
    ctx.beginPath();
    ctx.moveTo(gx, gy + i);
    ctx.lineTo(gx + PITCH.goalDepth, gy + i);
    ctx.stroke();
  }
  // Posts and crossbar.
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(left ? x : x + width, gy);
  ctx.lineTo(gx, gy);
  ctx.lineTo(gx, gy + PITCH.goalWidth);
  ctx.lineTo(left ? x : x + width, gy + PITCH.goalWidth);
  ctx.stroke();
}

function drawPlayer(ctx, player, isControlled, time) {
  const team = TEAMS[player.team];
  const hop = player.celebrateTimer > 0 ? Math.abs(Math.sin(time * 9)) * 9 : 0;
  const px = player.x;
  const py = player.y - hop;
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath();
  ctx.ellipse(player.x, player.y + 13, 13, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  // Controlled-player ring.
  if (isControlled) {
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(px, py, PHYSICS.playerRadius + 6, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.moveTo(px, py - PHYSICS.playerRadius - 16);
    ctx.lineTo(px - 6, py - PHYSICS.playerRadius - 25);
    ctx.lineTo(px + 6, py - PHYSICS.playerRadius - 25);
    ctx.closePath();
    ctx.fill();
  }
  // Body: kit circle with trim ring, shorts arc, facing tick.
  ctx.fillStyle = team.kitTrim;
  ctx.beginPath();
  ctx.arc(px, py, PHYSICS.playerRadius, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = team.kit;
  ctx.beginPath();
  ctx.arc(px, py, PHYSICS.playerRadius - 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = team.shorts;
  ctx.beginPath();
  ctx.arc(px, py + 7, 7, 0, Math.PI);
  ctx.fill();
  ctx.strokeStyle = team.kitTrim;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(px, py);
  ctx.lineTo(px + Math.cos(player.facing) * (PHYSICS.playerRadius + 3), py + Math.sin(player.facing) * (PHYSICS.playerRadius + 3));
  ctx.stroke();
  // Shirt number, big enough to read at a glance.
  ctx.fillStyle = team.numberColor;
  ctx.font = '700 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(player.number), px, py - 1);
  // Stamina arc under a tired player.
  if (player.stamina < 30) {
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(px, py, PHYSICS.playerRadius + 9, -Math.PI / 2, -Math.PI / 2 + (Math.PI * 2 * player.stamina) / 100);
    ctx.stroke();
  }
}

function drawBall(ctx, ball) {
  const speed = ballSpeed(ball);
  // Motion trail while the ball flies.
  if (speed > 420) {
    for (let i = 0; i < ball.trail.length; i += 1) {
      const spot = ball.trail[i];
      const alpha = (i / ball.trail.length) * 0.28;
      ctx.fillStyle = `rgba(255,255,255,${alpha.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(spot.x, spot.y, PHYSICS.ballRadius * (0.5 + (i / ball.trail.length) * 0.5), 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Shadow on the grass, shrinking as the ball rises.
  const shadowScale = clamp(1 - ball.z / 320, 0.45, 1);
  ctx.fillStyle = 'rgba(0,0,0,0.32)';
  ctx.beginPath();
  ctx.ellipse(ball.x, ball.y + 7, PHYSICS.ballRadius * shadowScale, 4.5 * shadowScale, 0, 0, Math.PI * 2);
  ctx.fill();
  const by = ball.y - ball.z;
  ctx.fillStyle = COLORS.ball;
  ctx.beginPath();
  ctx.arc(ball.x, by, PHYSICS.ballRadius, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  // Pentagon spots, so the ball reads even at speed.
  ctx.fillStyle = '#1e293b';
  ctx.beginPath();
  ctx.arc(ball.x, by, 3, 0, Math.PI * 2);
  ctx.fill();
  for (const [dx, dy] of [[-6, -4], [6, -4], [-6, 5], [6, 5]]) {
    ctx.beginPath();
    ctx.arc(ball.x + dx, by + dy, 1.8, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawScoreboard(ctx, match) {
  const cx = VIEW.width / 2;
  const top = 56;
  ctx.fillStyle = 'rgba(10,14,22,0.92)';
  roundRect(ctx, cx - 300, top, 600, 52, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 1.5;
  roundRect(ctx, cx - 300, top, 600, 52, 10);
  ctx.stroke();
  ctx.textBaseline = 'middle';
  // Home side, amber.
  ctx.fillStyle = TEAMS[0].kit;
  roundRect(ctx, cx - 292, top + 8, 118, 36, 6);
  ctx.fill();
  ctx.fillStyle = '#1c2733';
  ctx.font = '700 19px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('PELITA', cx - 233, top + 27);
  // Away side, teal.
  ctx.fillStyle = TEAMS[1].kit;
  roundRect(ctx, cx + 174, top + 8, 118, 36, 6);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.fillText('OMBAK', cx + 233, top + 27);
  // Score in the middle.
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 30px system-ui, sans-serif';
  ctx.fillText(`${match.score[0]}  –  ${match.score[1]}`, cx, top + 27);
  // Clock below the score, with the match length beside it.
  ctx.fillStyle = '#fde047';
  ctx.font = '700 15px system-ui, sans-serif';
  ctx.fillText(clockText(match), cx - 108, top + 27);
  ctx.fillStyle = '#cbd5e1';
  ctx.font = '600 13px system-ui, sans-serif';
  ctx.fillText('/ 02:00', cx + 108, top + 27);
}

function drawHud(ctx, match) {
  const controlled = match.controlled;
  // Stamina bar for the controlled player.
  if (controlled && match.phase === PHASE.PLAY) {
    const x = 24;
    const y = VIEW.height - 58;
    ctx.fillStyle = 'rgba(10,14,22,0.85)';
    roundRect(ctx, x, y, 260, 46, 8);
    ctx.fill();
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '700 13px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(`YOU  •  #${controlled.number} ${TEAMS[0].name.toUpperCase()}`, x + 12, y + 14);
    ctx.fillStyle = '#94a3b8';
    ctx.font = '700 10px system-ui, sans-serif';
    ctx.fillText('STAMINA', x + 12, y + 34);
    const barX = x + 72;
    const barY = y + 30;
    ctx.fillStyle = 'rgba(255,255,255,0.2)';
    roundRect(ctx, barX, barY, 176, 7, 3.5);
    ctx.fill();
    ctx.fillStyle = controlled.stamina > 30 ? '#4ade80' : '#f87171';
    roundRect(ctx, barX, barY, Math.max(4, 176 * (controlled.stamina / 100)), 7, 3.5);
    ctx.fill();
  }
  // Controls hint, bottom right.
  ctx.fillStyle = 'rgba(10,14,22,0.85)';
  roundRect(ctx, VIEW.width - 420, VIEW.height - 44, 396, 30, 8);
  ctx.fill();
  ctx.fillStyle = '#e2e8f0';
  ctx.font = '600 12px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('WASD move  •  J pass  •  K shoot  •  SHIFT sprint  •  Click to pass', VIEW.width - 222, VIEW.height - 29);
}

function drawBanner(ctx, match) {
  if (match.bannerTimer <= 0 || !match.banner) return;
  const alpha = clamp(match.bannerTimer, 0, 1);
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = 'rgba(10,14,22,0.82)';
  const w = 560;
  roundRect(ctx, VIEW.width / 2 - w / 2, 300, w, 76, 14);
  ctx.fill();
  ctx.strokeStyle = COLORS.gold;
  ctx.lineWidth = 3;
  roundRect(ctx, VIEW.width / 2 - w / 2, 300, w, 76, 14);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 34px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(match.banner, VIEW.width / 2, 338);
  ctx.restore();
}

function drawConfetti(ctx, match) {
  for (const piece of match.confetti) {
    ctx.save();
    ctx.translate(piece.x, piece.y);
    ctx.rotate(piece.spin);
    ctx.fillStyle = piece.color;
    ctx.fillRect(-piece.size / 2, -piece.size / 4, piece.size, piece.size / 2);
    ctx.restore();
  }
}

function drawTitleScreen(ctx, match, time) {
  ctx.fillStyle = 'rgba(8,12,20,0.72)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#fbbf24';
  ctx.font = '800 64px system-ui, sans-serif';
  ctx.fillText('STADIUM KICK', VIEW.width / 2, 300);
  ctx.fillStyle = '#ffffff';
  ctx.font = '600 24px system-ui, sans-serif';
  ctx.fillText('Pelita FC  vs  Ombak United  •  5-a-side football', VIEW.width / 2, 356);
  ctx.fillStyle = '#cbd5e1';
  ctx.font = '500 18px system-ui, sans-serif';
  ctx.fillText('Pass, press, shoot — first to 5 goals, or the best of 2 minutes, takes the match.', VIEW.width / 2, 396);
  const pulse = 0.65 + Math.sin(time * 3) * 0.35;
  ctx.fillStyle = `rgba(253,224,71,${pulse.toFixed(2)})`;
  ctx.font = '700 22px system-ui, sans-serif';
  ctx.fillText('Press ENTER or click to kick off', VIEW.width / 2, 452);
  ctx.fillStyle = '#94a3b8';
  ctx.font = '500 15px system-ui, sans-serif';
  ctx.fillText('WASD / Arrows move  •  J pass  •  K shoot  •  SHIFT sprint  •  Click to pass, right-click to shoot  •  M mute', VIEW.width / 2, 500);
}

function drawFullTimeScreen(ctx, match) {
  ctx.fillStyle = 'rgba(8,12,20,0.78)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#fbbf24';
  ctx.font = '800 56px system-ui, sans-serif';
  ctx.fillText('FULL TIME', VIEW.width / 2, 300);
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 34px system-ui, sans-serif';
  ctx.fillText(`${TEAMS[0].short} ${match.score[0]}  –  ${match.score[1]} ${TEAMS[1].short}`, VIEW.width / 2, 368);
  ctx.fillStyle = '#e2e8f0';
  ctx.font = '600 22px system-ui, sans-serif';
  ctx.fillText(matchResultText(match), VIEW.width / 2, 416);
  ctx.fillStyle = '#94a3b8';
  ctx.font = '500 17px system-ui, sans-serif';
  ctx.fillText('Press R to play again', VIEW.width / 2, 462);
}

export function renderGame(ctx, match, time) {
  drawStands(ctx, match, time);
  drawPitch(ctx);
  drawGoal(ctx, 0);
  drawGoal(ctx, 1);
  drawConfetti(ctx, match);
  // Players, sorted so lower ones draw over higher ones.
  const players = [...match.teams[0], ...match.teams[1]].sort((a, b) => a.y - b.y);
  for (const player of players) {
    drawPlayer(ctx, player, player === match.controlled && match.phase === PHASE.PLAY, time);
  }
  drawBall(ctx, match.ball);
  drawScoreboard(ctx, match);
  drawHud(ctx, match);
  drawBanner(ctx, match);
  if (match.phase === PHASE.TITLE) drawTitleScreen(ctx, match, time);
  if (match.phase === PHASE.FULLTIME) drawFullTimeScreen(ctx, match);
}
