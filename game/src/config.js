// Pitch, teams, match and physics constants for Stadium Kick.
// One place for every number the game balances on, so tuning never
// means hunting through the simulation or the renderer.
export const VIEW = { width: 1280, height: 800 };

// The pitch sits inside the stands; the scoreboard lives above it.
export const PITCH = {
  x: 70, y: 118, width: 1140, height: 564,
  goalWidth: 150, goalDepth: 26,
  lineWidth: 3,
};

export const MATCH = {
  // A full match lasts two real minutes, then FULL TIME.
  durationSeconds: 120,
  kickoffPauseSeconds: 1.4,
  goalCelebrationSeconds: 2.6,
  restartPauseSeconds: 0.9,
  // First team to this many goals ends the match early.
  mercyGoals: 5,
};

export const PHYSICS = {
  playerRadius: 15,
  ballRadius: 9,
  playerAccel: 1500,
  playerMaxSpeed: 265,
  sprintMaxSpeed: 335,
  sprintDrainPerSecond: 26,
  staminaRegenPerSecond: 14,
  // A tired player shoots and passes noticeably weaker.
  tiredSpeedFactor: 0.72,
  ballFriction: 0.55,
  ballMaxSpeed: 980,
  passSpeed: 560,
  shootSpeed: 880,
  shootLoft: 260,
  gravity: 620,
  // How close the ball must be to count as controlled.
  controlRadius: 22,
  tackleCooldownSeconds: 0.7,
};

export const TEAMS = [
  {
    id: 'home',
    name: 'Pelita FC',
    short: 'PEL',
    kit: '#f5b301',       // amber shirts
    kitTrim: '#7a4d00',
    shorts: '#1c2733',
    socks: '#f5b301',
    attacksRight: true,
    numberColor: '#1c2733',
  },
  {
    id: 'away',
    name: 'Ombak United',
    short: 'OMB',
    kit: '#0ea5b7',       // teal shirts
    kitTrim: '#064b55',
    shorts: '#ffffff',
    socks: '#0ea5b7',
    attacksRight: false,
    numberColor: '#ffffff',
  },
];

// Roles, in team-local pitch coordinates (0..1 across the pitch, from the
// team's own goal to the opponent's). Five-a-side: keeper, two defenders,
// one midfielder, one forward.
export const FORMATION = [
  { role: 'GK', x: 0.05, y: 0.50, number: 1 },
  { role: 'DF', x: 0.28, y: 0.28, number: 2 },
  { role: 'DF', x: 0.28, y: 0.72, number: 3 },
  { role: 'MF', x: 0.52, y: 0.50, number: 8 },
  { role: 'FW', x: 0.74, y: 0.50, number: 9 },
];

export const CROWD = {
  // Stand bands above and below the pitch, filled with spectator dots.
  topY: 64, bottomY: 700, dotGap: 13,
};

export const COLORS = {
  grassLight: '#3da33f',
  grassDark: '#379239',
  line: 'rgba(255,255,255,0.92)',
  stand: '#232a38',
  standRoof: '#161c28',
  ball: '#f8fafc',
  banner: '#111827',
  gold: '#fbbf24',
};
