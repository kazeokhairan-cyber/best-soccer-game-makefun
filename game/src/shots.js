// Screenshot scenes behind ?shot=kickoff|pass|shot|goal. Each one plays
// the real match forward from a fresh start with a seeded director
// steering Pelita (pass, dribble, shoot when in range), and freezes the
// frame the moment the scene asks for — so every screenshot is a frame
// the game itself produced, and the same seed always gives the same frame.
import { PITCH, TEAMS } from './config.js';
import { angleTo, distance } from './rng.js';
import { PHASE, forceGoal, startMatch, stepMatch } from './match.js';
import { ballSpeed, kickBall } from './ball.js';
import { choosePassTarget, passBall, shootBall } from './players.js';

const STEP = 1 / 60;
const MAX_SECONDS = 90;

// The director: Pelita's brain for a staged scene. It moves the human's
// player toward the goal, passes when pressed, shoots when in range.
function directorDrive(match, rng) {
  const controlled = match.controlled;
  const drive = { move: null, actions: { pass: false, shoot: false }, click: null, sprint: false };
  if (!controlled || match.phase !== PHASE.PLAY) return drive;
  const ball = match.ball;
  const goalX = TEAMS[0].attacksRight ? PITCH.x + PITCH.width : PITCH.x;
  const goalY = PITCH.y + PITCH.height / 2;
  const distGoal = distance(ball.x, ball.y, goalX, goalY);
  if (match.carrier === controlled) {
    const nearestFoe = match.teams[1]
      .map((p) => distance(p.x, p.y, ball.x, ball.y))
      .reduce((a, b) => Math.min(a, b), 999);
    if (distGoal < 300) {
      drive.actions.shoot = true;
      return drive;
    }
    if (nearestFoe < 60) {
      drive.actions.pass = true;
      return drive;
    }
    const angle = angleTo(controlled.x, controlled.y, goalX, goalY);
    drive.move = { x: Math.cos(angle), y: Math.sin(angle) };
    drive.sprint = nearestFoe > 130;
    return drive;
  }
  const angle = angleTo(controlled.x, controlled.y, ball.x, ball.y);
  drive.move = { x: Math.cos(angle), y: Math.sin(angle) };
  drive.sprint = distance(controlled.x, controlled.y, ball.x, ball.y) > 160;
  return drive;
}

function simulate(match, rng, seconds, until) {
  const steps = Math.floor(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    stepMatch(match, STEP, directorDrive(match, rng), rng);
    if (until && until(match)) return true;
  }
  return false;
}

// Kickoff: a few seconds in, the ball moving and the teams spread.
function stageKickoff(match, rng) {
  startMatch(match);
  simulate(match, rng, 4.6, null);
  return 'kickoff';
}

// A pass travelling between two Pelita players, mid-flight, mid-match.
function stagePass(match, rng) {
  startMatch(match);
  const found = simulate(match, rng, MAX_SECONDS, (m) => {
    return m.phase === PHASE.PLAY && m.clock > 6 && !m.carrier && ballSpeed(m.ball) > 380 && m.ball.kickCooldown <= 0.05;
  });
  if (!found) {
    const carrier = match.teams[0].find((p) => p.role === 'MF');
    const target = match.teams[0].find((p) => p.role === 'FW');
    match.carrier = carrier;
    carrier.x = PITCH.x + PITCH.width * 0.45;
    carrier.y = PITCH.y + PITCH.height * 0.4;
    target.x = PITCH.x + PITCH.width * 0.7;
    target.y = PITCH.y + PITCH.height * 0.6;
    passBall(match.teams, carrier, match.ball, target, rng);
    match.carrier = null;
    simulate(match, rng, 0.22, null);
  }
  return 'pass';
}

// A shot rising toward the goal, the keeper already diving.
function stageShot(match, rng) {
  startMatch(match);
  const found = simulate(match, rng, MAX_SECONDS, (m) => {
    return m.phase === PHASE.PLAY && !m.carrier && ballSpeed(m.ball) > 640 && m.ball.z > 12;
  });
  if (!found) {
    const shooter = match.teams[0].find((p) => p.role === 'FW');
    shooter.x = PITCH.x + PITCH.width * 0.72;
    shooter.y = PITCH.y + PITCH.height * 0.5;
    match.carrier = shooter;
    match.ball.x = shooter.x + 18;
    match.ball.y = shooter.y;
    shootBall(shooter, match.ball, rng);
    match.carrier = null;
    simulate(match, rng, 0.28, null);
  }
  return 'shot';
}

// A goal: the celebration frame, confetti falling, crowd on its feet.
function stageGoal(match, rng) {
  startMatch(match);
  const found = simulate(match, rng, MAX_SECONDS, (m) => m.phase === PHASE.GOAL);
  if (!found) forceGoal(match, 0);
  simulate(match, rng, 0.85, null);
  return 'goal';
}

const SCENES = { kickoff: stageKickoff, pass: stagePass, shot: stageShot, goal: stageGoal };

/**
 * Set `match` to the named scene (kickoff, pass, shot or goal; any other
 * name is kickoff) and return the scene name.
 */
export function stageShotScene(name, match, rng) {
  const scene = SCENES[name] || SCENES.kickoff;
  return scene(match, rng);
}
