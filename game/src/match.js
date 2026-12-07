// The match: phases, the clock, the score, possession, tackles, goals
// and restarts. The renderer and the sounds read the events this file
// raises; the screenshots drive it forward with scripted inputs.
import { MATCH, PHYSICS, PITCH, TEAMS } from './config.js';
import { clamp, distance } from './rng.js';
import {
  aiWithBall,
  aiWithoutBall,
  choosePassTarget,
  createTeams,
  nearestTeammate,
  passBall,
  placeForKickoff,
  shootBall,
  stepPlayer,
  movePlayerToward,
} from './players.js';
import { ballSpeed, createBall, kickBall, resetBall, stepBall } from './ball.js';
import { angleTo } from './rng.js';

export const PHASE = {
  TITLE: 'title',
  KICKOFF: 'kickoff',
  PLAY: 'play',
  GOAL: 'goal',
  RESTART: 'restart',
  FULLTIME: 'fulltime',
};

export function createMatch(seed) {
  return {
    seed,
    phase: PHASE.TITLE,
    phaseTimer: 0,
    clock: 0,
    score: [0, 0],
    teams: createTeams(),
    ball: createBall(),
    // The player with the ball, or null while it is loose.
    carrier: null,
    // The human's controlled player (home team).
    controlled: null,
    kickoffTeam: 0,
    // The last event, for sounds and banners: 'goal' | 'whistle' | null.
    event: null,
    eventTeam: 0,
    banner: '',
    bannerTimer: 0,
    restartKind: '',
    restartX: 0,
    restartY: 0,
    restartTeam: 0,
    // Crowd excitement 0..1, decays; goals push it to 1.
    crowdEnergy: 0.35,
    // Confetti particles for a goal celebration.
    confetti: [],
    // Which half of the match the clock is in, for the scoreboard.
    scorer: null,
  };
}

export function startMatch(match) {
  match.phase = PHASE.KICKOFF;
  match.phaseTimer = MATCH.kickoffPauseSeconds;
  match.clock = 0;
  match.score = [0, 0];
  match.kickoffTeam = 0;
  match.crowdEnergy = 0.35;
  match.confetti = [];
  placeForKickoff(match.teams, 0);
  resetBall(match.ball, PITCH.x + PITCH.width / 2, PITCH.y + PITCH.height / 2);
  match.carrier = match.teams[0].find((p) => p.role === 'FW');
  match.controlled = match.carrier;
  match.banner = 'KICK OFF';
  match.bannerTimer = 1.2;
  match.event = 'whistle';
}

function goalMouthY() {
  return { top: PITCH.y + PITCH.height / 2 - PITCH.goalWidth / 2, bottom: PITCH.y + PITCH.height / 2 + PITCH.goalWidth / 2 };
}

function scoreGoal(match, scoringTeam) {
  match.score[scoringTeam] += 1;
  match.scorer = scoringTeam;
  match.event = 'goal';
  match.eventTeam = scoringTeam;
  match.phase = PHASE.GOAL;
  match.phaseTimer = MATCH.goalCelebrationSeconds;
  match.crowdEnergy = 1;
  match.banner = `GOAL! ${TEAMS[scoringTeam].name.toUpperCase()}!`;
  match.bannerTimer = MATCH.goalCelebrationSeconds;
  for (const player of match.teams[scoringTeam]) {
    player.celebrateTimer = MATCH.goalCelebrationSeconds;
  }
  spawnConfetti(match);
  if (match.score[scoringTeam] >= MATCH.mercyGoals) {
    match.phaseTimer = Math.min(match.phaseTimer, 1.6);
  }
}

function spawnConfetti(match) {
  const colors = ['#fbbf24', '#f472b6', '#38bdf8', '#a3e635', '#ffffff'];
  for (let i = 0; i < 160; i += 1) {
    match.confetti.push({
      x: PITCH.x + Math.random() * PITCH.width,
      y: PITCH.y + Math.random() * PITCH.height * 0.5,
      vx: (Math.random() - 0.5) * 120,
      vy: 40 + Math.random() * 120,
      size: 3 + Math.random() * 5,
      color: colors[i % colors.length],
      spin: Math.random() * Math.PI,
      spinSpeed: (Math.random() - 0.5) * 8,
    });
  }
}

function endMatch(match) {
  match.phase = PHASE.FULLTIME;
  match.phaseTimer = 0;
  match.event = 'whistle';
  match.banner = 'FULL TIME';
  match.bannerTimer = 999;
}

function kickoffAfterGoal(match) {
  match.kickoffTeam = 1 - match.scorer;
  match.phase = PHASE.KICKOFF;
  match.phaseTimer = MATCH.kickoffPauseSeconds;
  placeForKickoff(match.teams, match.kickoffTeam);
  resetBall(match.ball, PITCH.x + PITCH.width / 2, PITCH.y + PITCH.height / 2);
  match.carrier = match.teams[match.kickoffTeam].find((p) => p.role === 'FW');
  match.controlled = match.carrier;
  match.banner = 'KICK OFF';
  match.bannerTimer = 1.0;
}

// A restart (throw-in, corner, goal kick) after the ball leaves play.
function awardRestart(match, kind, team, x, y) {
  match.phase = PHASE.RESTART;
  match.phaseTimer = MATCH.restartPauseSeconds;
  match.restartKind = kind;
  match.restartTeam = team;
  match.restartX = clamp(x, PITCH.x + 20, PITCH.x + PITCH.width - 20);
  match.restartY = clamp(y, PITCH.y + 20, PITCH.y + PITCH.height - 20);
  match.banner = kind;
  match.bannerTimer = MATCH.restartPauseSeconds;
  match.carrier = null;
  resetBall(match.ball, match.restartX, match.restartY);
}

function takeRestart(match) {
  const taker = nearestTeammate(match.teams, match.restartTeam, match.restartX, match.restartY, null);
  if (!taker) return;
  taker.x = match.restartX;
  taker.y = match.restartY;
  match.carrier = taker;
  match.controlled = match.restartTeam === 0 ? taker : match.controlled;
  match.phase = PHASE.PLAY;
  // The taker passes in field at once, so play restarts cleanly.
  const target = choosePassTarget(match.teams, taker, match.ball, Math.random);
  if (target) passBall(match.teams, taker, match.ball, target, Math.random);
  else kickBall(match.ball, TEAMS[match.restartTeam].attacksRight ? 0 : Math.PI, 420, 0, match.restartTeam);
}

// Who, if anyone, has the ball under control right now.
function findCarrier(match) {
  const ball = match.ball;
  if (ball.z > 26 || ballSpeed(ball) > 300 || ball.kickCooldown > 0) return null;
  let best = null;
  let bestDist = PHYSICS.controlRadius;
  for (let team = 0; team < 2; team += 1) {
    for (const player of match.teams[team]) {
      if (player.role === 'GK' && player.diveTimer > 0) continue;
      const d = distance(player.x, player.y, ball.x, ball.y);
      if (d < bestDist) {
        bestDist = d;
        best = player;
      }
    }
  }
  return best;
}

// A defender close to the carrier can win the ball; a keeper smothers a
// slow ball in the box.
function tryTackles(match, rng) {
  const carrier = match.carrier;
  if (!carrier || match.ball.kickCooldown > 0) return;
  for (const foe of match.teams[1 - carrier.team]) {
    if (foe.tackleCooldown > 0) continue;
    const d = distance(foe.x, foe.y, match.ball.x, match.ball.y);
    if (d < PHYSICS.controlRadius + 6) {
      foe.tackleCooldown = PHYSICS.tackleCooldownSeconds;
      const chance = foe.role === 'GK' ? 0.6 : 0.34;
      if (rng() < chance) {
        match.carrier = foe;
        match.ball.vx = 0;
        match.ball.vy = 0;
        match.event = 'tackle';
        if (foe.team === 0) match.controlled = foe;
        return;
      }
    }
  }
}

// The ball crossing a line: goal, or a restart the other way.
function checkOutOfBounds(match) {
  const ball = match.ball;
  const mouth = goalMouthY();
  const inMouth = ball.y > mouth.top && ball.y < mouth.bottom;
  if (ball.x < PITCH.x - 2) {
    if (inMouth && ball.z < 30) {
      scoreGoal(match, 1);
      return;
    }
    // Left goal is Pelita's: an attacker's last touch is a goal kick for
    // Pelita, a defender's is a corner for Ombak.
    const last = ball.lastTouchTeam;
    awardRestart(match, last === 1 ? 'GOAL KICK — PELITA' : 'CORNER — OMBAK', last === 1 ? 0 : 1, PITCH.x + 30, ball.y);
    return;
  }
  if (ball.x > PITCH.x + PITCH.width + 2) {
    if (inMouth && ball.z < 30) {
      scoreGoal(match, 0);
      return;
    }
    // Right goal is Ombak's: the mirror image of the left line.
    const last = ball.lastTouchTeam;
    awardRestart(match, last === 0 ? 'GOAL KICK — OMBAK' : 'CORNER — PELITA', last === 0 ? 1 : 0, PITCH.x + PITCH.width - 30, ball.y);
    return;
  }
  if (ball.y < PITCH.y + 2 || ball.y > PITCH.y + PITCH.height - 2) {
    const last = ball.lastTouchTeam;
    awardRestart(match, 'THROW-IN', 1 - last, ball.x, ball.y < PITCH.y + PITCH.height / 2 ? PITCH.y + 24 : PITCH.y + PITCH.height - 24);
  }
}

function dribbleBallWithCarrier(match) {
  const carrier = match.carrier;
  if (!carrier) return;
  const ball = match.ball;
  const ahead = 16;
  ball.x = carrier.x + Math.cos(carrier.facing) * ahead;
  ball.y = carrier.y + Math.sin(carrier.facing) * ahead;
  ball.z = 0;
  ball.vx = carrier.vx * 0.9;
  ball.vy = carrier.vy * 0.9;
  ball.lastTouchTeam = carrier.team;
}

// The human's actions this frame: pass, shoot, or pass toward the click.
function humanActions(match, actions, click, rng) {
  const controlled = match.controlled;
  if (!controlled || match.phase !== PHASE.PLAY) return;
  if (match.carrier !== controlled) return;
  if (actions.pass) {
    const target = choosePassTarget(match.teams, controlled, match.ball, rng);
    if (target) {
      passBall(match.teams, controlled, match.ball, target, rng);
      match.carrier = null;
      match.event = 'pass';
      return;
    }
  }
  if (actions.shoot) {
    shootBall(controlled, match.ball, rng);
    match.carrier = null;
    match.event = 'shoot';
    return;
  }
  if (click) {
    if (click.shoot) {
      shootBall(controlled, match.ball, rng);
      match.carrier = null;
      match.event = 'shoot';
    } else {
      const target = nearestTeammate(match.teams, 0, click.x, click.y, controlled);
      const nearClick = target && distance(target.x, target.y, click.x, click.y) < 120;
      if (nearClick) {
        passBall(match.teams, controlled, match.ball, target, rng);
      } else {
        const angle = angleTo(match.ball.x, match.ball.y, click.x, click.y);
        kickBall(match.ball, angle, PHYSICS.passSpeed, 0, 0);
      }
      match.carrier = null;
      match.event = 'pass';
    }
  }
}

// Keep the human on the most useful player: the carrier when attacking,
// the closest player to the ball when defending.
function autoSwitchControl(match) {
  if (match.phase !== PHASE.PLAY) return;
  if (match.carrier && match.carrier.team === 0) {
    match.controlled = match.carrier;
    return;
  }
  if (!match.carrier || match.carrier.team === 1) {
    const closest = nearestTeammate(match.teams, 0, match.ball.x, match.ball.y, null);
    if (closest && closest !== match.controlled) match.controlled = closest;
  }
}

// One fixed step of the match. `drive` carries the human's input for the
// frame: { move, actions, click, sprint }.
export function stepMatch(match, dt, drive, rng) {
  match.event = null;
  if (match.bannerTimer > 0) match.bannerTimer -= dt;
  match.crowdEnergy = Math.max(0.3, match.crowdEnergy - dt * 0.12);
  for (const piece of match.confetti) {
    piece.x += piece.vx * dt;
    piece.y += piece.vy * dt;
    piece.spin += piece.spinSpeed * dt;
  }
  match.confetti = match.confetti.filter((p) => p.y < PITCH.y + PITCH.height + 30);

  if (match.phase === PHASE.TITLE || match.phase === PHASE.FULLTIME) {
    // The title screen idles with the teams in formation; full time rests.
    for (const team of match.teams) for (const p of team) stepPlayer(p, dt);
    return;
  }

  if (match.phase === PHASE.KICKOFF) {
    match.phaseTimer -= dt;
    if (match.phaseTimer <= 0) {
      match.phase = PHASE.PLAY;
      match.event = 'whistle';
    }
    return;
  }

  if (match.phase === PHASE.GOAL) {
    match.phaseTimer -= dt;
    stepBall(match.ball, dt);
    // The ball stays in the net: stop it at the back of the goal.
    const leftBound = PITCH.x - PITCH.goalDepth + 8;
    const rightBound = PITCH.x + PITCH.width + PITCH.goalDepth - 8;
    if (match.ball.x < leftBound) {
      match.ball.x = leftBound;
      match.ball.vx = 0;
    }
    if (match.ball.x > rightBound) {
      match.ball.x = rightBound;
      match.ball.vx = 0;
    }
    for (const team of match.teams) for (const p of team) stepPlayer(p, dt);
    if (match.phaseTimer <= 0) {
      if (match.score[match.scorer] >= MATCH.mercyGoals) endMatch(match);
      else kickoffAfterGoal(match);
    }
    return;
  }

  if (match.phase === PHASE.RESTART) {
    match.phaseTimer -= dt;
    if (match.phaseTimer <= 0) takeRestart(match);
    return;
  }

  // PHASE.PLAY
  match.clock += dt;
  if (match.clock >= MATCH.durationSeconds) {
    match.clock = MATCH.durationSeconds;
    endMatch(match);
    return;
  }

  humanActions(match, drive.actions, drive.click, rng);

  // Move the human's player; everyone else is AI.
  const controlled = match.controlled;
  if (controlled) {
    if (drive.move) {
      movePlayerToward(controlled, controlled.x + drive.move.x * 60, controlled.y + drive.move.y * 60, dt, drive.sprint);
      controlled.facing = Math.atan2(drive.move.y, drive.move.x);
    } else {
      movePlayerToward(controlled, controlled.x, controlled.y, dt, false);
    }
  }
  for (let team = 0; team < 2; team += 1) {
    for (const player of match.teams[team]) {
      if (player === controlled) continue;
      if (match.carrier === player) aiWithBall(player, match.teams, match.ball, rng, dt);
      else aiWithoutBall(player, match.teams, match.ball, match.carrier, rng, dt);
    }
  }
  for (const team of match.teams) for (const p of team) stepPlayer(p, dt);

  dribbleBallWithCarrier(match);
  if (!match.carrier) stepBall(match.ball, dt);

  // A loose ball is claimed by whoever reaches it first.
  if (!match.carrier) {
    const claimed = findCarrier(match);
    if (claimed) {
      match.carrier = claimed;
      if (claimed.team === 0) match.controlled = claimed;
    }
  }
  tryTackles(match, rng);
  autoSwitchControl(match);
  checkOutOfBounds(match);
}

// A goal forced through the game's own scoring path, used only when a
// staged simulation has not produced one in its time window.
export function forceGoal(match, team) {
  scoreGoal(match, team);
}

// Formatted clock for the scoreboard, MM:SS counting up to 02:00.
export function clockText(match) {
  const total = Math.floor(match.clock);
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

export function matchResultText(match) {
  const [home, away] = match.score;
  if (home > away) return `${TEAMS[0].name} win ${home}–${away}!`;
  if (away > home) return `${TEAMS[1].name} win ${away}–${home}!`;
  return `Draw ${home}–${away} — honours even!`;
}
