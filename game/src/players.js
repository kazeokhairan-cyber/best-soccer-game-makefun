// Players: their bodies, stamina and movement, plus the AI that makes
// teammates support a move, opponents press the carrier, and keepers
// guard their goal. The human controls one player at a time; the rest
// of their team is driven by the same AI.
import { FORMATION, PHYSICS, PITCH, TEAMS } from './config.js';
import { angleTo, clamp, distance, moveToward } from './rng.js';
import { ballSpeed, kickBall } from './ball.js';

export function createPlayer(teamIndex, slot) {
  const formation = FORMATION[slot];
  return {
    team: teamIndex,
    slot,
    role: formation.role,
    number: formation.number,
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    // Where the player faces, for the direction tick and passing.
    facing: TEAMS[teamIndex].attacksRight ? 0 : Math.PI,
    stamina: 100,
    sprinting: false,
    tackleCooldown: 0,
    // Keeper dive: a burst toward the ball with a timer.
    diveTimer: 0,
    diveVx: 0,
    diveVy: 0,
    // Celebration hop after a goal (seconds left).
    celebrateTimer: 0,
    // AI decision clock for the player with the ball.
    decideTimer: 0,
    // Home position in team-local coordinates, for holding shape.
    homeX: formation.x,
    homeY: formation.y,
  };
}

export function createTeams() {
  const teams = [[], []];
  for (let team = 0; team < 2; team += 1) {
    for (let slot = 0; slot < FORMATION.length; slot += 1) {
      teams[team].push(createPlayer(team, slot));
    }
  }
  return teams;
}

// Place every player at their formation spot for a kickoff. `attacking`
// is the team that starts with the ball.
export function placeForKickoff(teams, attacking) {
  for (let team = 0; team < 2; team += 1) {
    const attacksRight = TEAMS[team].attacksRight;
    for (const player of teams[team]) {
      const localX = attacksRight ? player.homeX : 1 - player.homeX;
      player.x = PITCH.x + localX * PITCH.width;
      player.y = PITCH.y + player.homeY * PITCH.height;
      // The forward of the kicking-off team stands over the ball.
      if (team === attacking && player.role === 'FW') {
        player.x = PITCH.x + PITCH.width / 2 + (attacksRight ? -26 : 26);
        player.y = PITCH.y + PITCH.height / 2;
      }
      player.vx = 0;
      player.vy = 0;
      player.facing = attacksRight ? 0 : Math.PI;
      player.diveTimer = 0;
      player.celebrateTimer = 0;
    }
  }
}

// The keeper's home: on the goal line, shaded toward the ball.
export function keeperHome(player, ball) {
  const goalX = TEAMS[player.team].attacksRight
    ? PITCH.x
    : PITCH.x + PITCH.width;
  const t = clamp((ball.y - (PITCH.y + PITCH.height / 2)) / (PITCH.height / 2), -1, 1);
  const out = clamp(1 - Math.abs(ball.x - goalX) / PITCH.width, 0, 1) * 34;
  return {
    x: goalX + (TEAMS[player.team].attacksRight ? 14 : -14) + (TEAMS[player.team].attacksRight ? out : -out),
    y: PITCH.y + PITCH.height / 2 + t * 46,
  };
}

function teamGoalX(teamIndex) {
  return TEAMS[teamIndex].attacksRight
    ? PITCH.x + PITCH.width
    : PITCH.x;
}

// Where a player without the ball should stand: their formation spot,
// pushed toward the ball when their team is defending, spread wide when
// their team is attacking.
export function supportSpot(player, ball, hasBall) {
  const attacksRight = TEAMS[player.team].attacksRight;
  const localX = attacksRight ? player.homeX : 1 - player.homeX;
  let x = PITCH.x + localX * PITCH.width;
  let y = PITCH.y + player.homeY * PITCH.height;
  const ballT = (ball.x - PITCH.x) / PITCH.width;
  const shift = attacksRight ? ballT : 1 - ballT;
  if (hasBall) {
    // Attacking shape: push up and spread toward the wings.
    x += (attacksRight ? 1 : -1) * shift * 90;
    const wing = player.homeY < 0.5 ? -1 : 1;
    y += wing * 26;
  } else {
    // Defending shape: drop toward our own goal and tuck in.
    x += (attacksRight ? -1 : 1) * (1 - shift) * 70;
    y += (PITCH.y + PITCH.height / 2 - y) * 0.12;
  }
  return { x: clamp(x, PITCH.x + 16, PITCH.x + PITCH.width - 16), y: clamp(y, PITCH.y + 16, PITCH.y + PITCH.height - 16) };
}

export function movePlayerToward(player, targetX, targetY, dt, sprint) {
  const dx = targetX - player.x;
  const dy = targetY - player.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 4) {
    player.vx = moveToward(player.vx, 0, PHYSICS.playerAccel * dt);
    player.vy = moveToward(player.vy, 0, PHYSICS.playerAccel * dt);
  } else {
    const wantSprint = sprint && player.stamina > 8 && dist > 30;
    const maxSpeed = wantSprint ? PHYSICS.sprintMaxSpeed : PHYSICS.playerMaxSpeed;
    const tired = player.stamina < 25 ? PHYSICS.tiredSpeedFactor : 1;
    player.vx = moveToward(player.vx, (dx / dist) * maxSpeed * tired, PHYSICS.playerAccel * dt);
    player.vy = moveToward(player.vy, (dy / dist) * maxSpeed * tired, PHYSICS.playerAccel * dt);
    player.facing = Math.atan2(dy, dx);
    player.sprinting = wantSprint;
  }
  if (player.sprinting) {
    player.stamina = Math.max(0, player.stamina - PHYSICS.sprintDrainPerSecond * dt);
  } else {
    player.stamina = Math.min(100, player.stamina + PHYSICS.staminaRegenPerSecond * dt);
  }
}

export function stepPlayer(player, dt) {
  if (player.diveTimer > 0) {
    player.diveTimer -= dt;
    player.x += player.diveVx * dt;
    player.y += player.diveVy * dt;
  } else {
    player.x += player.vx * dt;
    player.y += player.vy * dt;
  }
  if (player.celebrateTimer > 0) player.celebrateTimer -= dt;
  if (player.tackleCooldown > 0) player.tackleCooldown -= dt;
  player.x = clamp(player.x, PITCH.x - PITCH.goalDepth, PITCH.x + PITCH.width + PITCH.goalDepth);
  player.y = clamp(player.y, PITCH.y + 12, PITCH.y + PITCH.height - 12);
}

// The closest teammate to a point, excluding `except`.
export function nearestTeammate(teams, teamIndex, x, y, except) {
  let best = null;
  let bestDist = Infinity;
  for (const player of teams[teamIndex]) {
    if (player === except) continue;
    const d = distance(player.x, player.y, x, y);
    if (d < bestDist) {
      bestDist = d;
      best = player;
    }
  }
  return best;
}

// Pick the best pass target: a teammate ahead of the carrier, preferring
// one with space and a lane toward the opponent's goal.
export function choosePassTarget(teams, carrier, ball, rng) {
  const goalX = teamGoalX(carrier.team);
  let best = null;
  let bestScore = -Infinity;
  for (const mate of teams[carrier.team]) {
    if (mate === carrier) continue;
    const d = distance(carrier.x, carrier.y, mate.x, mate.y);
    if (d < 40 || d > 520) continue;
    const forward = (mate.x - carrier.x) * (TEAMS[carrier.team].attacksRight ? 1 : -1);
    const towardGoal = 1 - Math.abs(mate.x - goalX) / PITCH.width;
    let space = 0;
    for (const foe of teams[1 - carrier.team]) {
      space += distance(mate.x, mate.y, foe.x, foe.y);
    }
    const score = forward * 0.9 + towardGoal * 140 + space * 0.08 + rng() * 24 - d * 0.12;
    if (score > bestScore) {
      bestScore = score;
      best = mate;
    }
  }
  return best;
}

export function passBall(teams, carrier, ball, target, rng) {
  const lead = 0.18;
  const tx = target.x + target.vx * lead;
  const ty = target.y + target.vy * lead;
  const angle = angleTo(ball.x, ball.y, tx, ty);
  const tired = carrier.stamina < 25 ? PHYSICS.tiredSpeedFactor : 1;
  kickBall(ball, angle, PHYSICS.passSpeed * tired, 0, carrier.team);
  return target;
}

export function shootBall(carrier, ball, rng) {
  const goalX = teamGoalX(carrier.team);
  const goalY = PITCH.y + PITCH.height / 2 + (rng() - 0.5) * (PITCH.goalWidth - 46);
  const angle = angleTo(ball.x, ball.y, goalX, goalY);
  const dist = distance(ball.x, ball.y, goalX, goalY);
  const tired = carrier.stamina < 25 ? PHYSICS.tiredSpeedFactor : 1;
  const power = clamp(1.15 - dist / 1400, 0.7, 1.1) * tired;
  kickBall(ball, angle, PHYSICS.shootSpeed * power, PHYSICS.shootLoft * (0.5 + rng() * 0.7), carrier.team);
}

// An AI decision for a player who has the ball: dribble, pass or shoot.
export function aiWithBall(player, teams, ball, rng, dt) {
  const goalX = teamGoalX(player.team);
  const distGoal = distance(ball.x, ball.y, goalX, PITCH.y + PITCH.height / 2);
  const nearestFoe = nearestTeammate(teams, 1 - player.team, ball.x, ball.y, null);
  const foeDist = nearestFoe ? distance(ball.x, ball.y, nearestFoe.x, nearestFoe.y) : 999;
  player.decideTimer -= dt;
  if (player.decideTimer <= 0) {
    player.decideTimer = 0.35 + rng() * 0.3;
    if (distGoal < 330 && rng() < 0.75) {
      shootBall(player, ball, rng);
      return;
    }
    if (foeDist < 55 && rng() < 0.7) {
      const target = choosePassTarget(teams, player, ball, rng);
      if (target) {
        passBall(teams, player, ball, target, rng);
        return;
      }
    }
    if (distGoal < 520 && rng() < 0.3) {
      const target = choosePassTarget(teams, player, ball, rng);
      if (target) {
        passBall(teams, player, ball, target, rng);
        return;
      }
    }
  }
  // Dribble toward the goal, veering away from the nearest opponent.
  let tx = goalX;
  let ty = PITCH.y + PITCH.height / 2;
  if (nearestFoe && foeDist < 90) {
    const away = angleTo(nearestFoe.x, nearestFoe.y, ball.x, ball.y);
    tx = ball.x + Math.cos(away) * 120;
    ty = ball.y + Math.sin(away) * 120;
  }
  movePlayerToward(player, tx, ty, dt, foeDist > 120);
}

// An AI decision for a player without the ball.
export function aiWithoutBall(player, teams, ball, carrier, rng, dt) {
  if (player.role === 'GK') {
    const home = keeperHome(player, ball);
    const shotComing = ballSpeed(ball) > 620 && ball.lastTouchTeam !== player.team;
    if (shotComing && player.diveTimer <= 0) {
      const timeToGoal = Math.abs((teamGoalX(player.team) - ball.x) / (ball.vx || 1));
      if (timeToGoal < 0.55) {
        player.diveTimer = 0.45;
        const diveAngle = Math.atan2(ball.y - player.y, ball.x - player.x);
        player.diveVx = Math.cos(diveAngle) * 520;
        player.diveVy = Math.sin(diveAngle) * 520;
      }
    }
    if (player.diveTimer <= 0) movePlayerToward(player, home.x, home.y, dt, false);
    return;
  }
  const myTeamHasBall = carrier !== null && carrier.team === player.team;
  const ballTeam = carrier ? carrier.team : (ball.lastTouchTeam ?? 0);
  const isClosest = nearestTeammate(teams, player.team, ball.x, ball.y, null) === player;
  const isSecond = (() => {
    const sorted = [...teams[player.team]].sort(
      (a, b) => distance(a.x, a.y, ball.x, ball.y) - distance(b.x, b.y, ball.x, ball.y),
    );
    return sorted[1] === player;
  })();
  if (ballTeam !== player.team && (isClosest || (isSecond && ballSpeed(ball) < 200))) {
    // Press the carrier: chase the ball, cutting off the lane to our goal.
    const goalX = teamGoalX(1 - player.team);
    const chaseX = ball.x + (goalX - ball.x) * 0.08;
    const chaseY = ball.y + (PITCH.y + PITCH.height / 2 - ball.y) * 0.08;
    movePlayerToward(player, chaseX, chaseY, dt, distance(player.x, player.y, ball.x, ball.y) > 130);
  } else {
    const spot = supportSpot(player, ball, myTeamHasBall);
    movePlayerToward(player, spot.x, spot.y, dt, false);
  }
}
