// The ball: position on the pitch, velocity, and height above the ground
// (z) so a lofted shot visibly rises and its shadow stays on the grass.
import { PHYSICS, PITCH } from './config.js';
import { clamp } from './rng.js';

export function createBall() {
  return {
    x: PITCH.x + PITCH.width / 2,
    y: PITCH.y + PITCH.height / 2,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    // Which team last touched it (for throw-ins and corners).
    lastTouchTeam: 0,
    // Frames since the last kick, so a fresh pass is not instantly stolen.
    kickCooldown: 0,
    // Rolling trail: recent positions, drawn faint when the ball is fast.
    trail: [],
  };
}

export function resetBall(ball, x, y) {
  ball.x = x;
  ball.y = y;
  ball.z = 0;
  ball.vx = 0;
  ball.vy = 0;
  ball.vz = 0;
  ball.kickCooldown = 0;
  ball.trail.length = 0;
}

export function kickBall(ball, angle, speed, loft, teamIndex) {
  ball.vx = Math.cos(angle) * speed;
  ball.vy = Math.sin(angle) * speed;
  ball.vz = loft || 0;
  ball.lastTouchTeam = teamIndex;
  ball.kickCooldown = 0.25;
}

export function ballSpeed(ball) {
  return Math.hypot(ball.vx, ball.vy);
}

export function stepBall(ball, dt) {
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  const friction = Math.exp(-PHYSICS.ballFriction * dt);
  ball.vx *= friction;
  ball.vy *= friction;
  if (Math.abs(ball.vx) < 4) ball.vx = 0;
  if (Math.abs(ball.vy) < 4) ball.vy = 0;
  if (ball.z > 0 || ball.vz > 0) {
    ball.z += ball.vz * dt;
    ball.vz -= PHYSICS.gravity * dt;
    if (ball.z <= 0) {
      ball.z = 0;
      ball.vz = 0;
    }
  }
  if (ball.kickCooldown > 0) ball.kickCooldown -= dt;
  ball.trail.push({ x: ball.x, y: ball.y });
  if (ball.trail.length > 7) ball.trail.shift();
}

export function clampBallToPitch(ball) {
  ball.x = clamp(ball.x, PITCH.x - PITCH.goalDepth, PITCH.x + PITCH.width + PITCH.goalDepth);
  ball.y = clamp(ball.y, PITCH.y, PITCH.y + PITCH.height);
}
