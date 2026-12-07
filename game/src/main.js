// The game loop: reads input, steps the match, plays the sounds its
// events ask for, and draws every frame. With ?shot=<scene> in the URL
// it stages that screenshot scene instead and renders one frozen frame.
import { VIEW } from './config.js';
import { createRng } from './rng.js';
import { consumeActions, consumeClick, createInput, readMoveDirection } from './input.js';
import {
  playCheer,
  playKick,
  playPass,
  playWhistle,
  startCrowdBed,
  toggleMute,
  unlockAudio,
} from './audio.js';
import { PHASE, createMatch, startMatch, stepMatch } from './match.js';
import { placeForKickoff } from './players.js';
import { renderGame } from './render.js';
import { stageShotScene } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = VIEW.width;
canvas.height = VIEW.height;

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const seed = Number(params.get('seed') || '7');
const rng = createRng(Number.isFinite(seed) ? seed : 7);

const match = createMatch(seed);
const input = createInput(canvas);

let lastTime = performance.now();
let time = 0;

// Sounds for the match events the step just raised.
function playEventSounds() {
  if (match.event === 'goal') {
    playCheer();
    playWhistle(1);
  } else if (match.event === 'whistle') {
    playWhistle(2);
  } else if (match.event === 'pass') {
    playPass();
  } else if (match.event === 'shoot') {
    playKick(1);
  } else if (match.event === 'tackle') {
    playKick(0.4);
  }
}

function readDrive() {
  return {
    move: readMoveDirection(input),
    actions: consumeActions(input),
    click: consumeClick(input),
    sprint: input.sprintHeld,
  };
}

function frame(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  time += dt;
  if (match.phase === PHASE.TITLE) {
    const drive = readDrive();
    if (drive.actions.pass || drive.actions.shoot || drive.click || input.keys.has('Enter')) {
      unlockAudio();
      startCrowdBed();
      startMatch(match);
    }
  } else if (match.phase === PHASE.FULLTIME) {
    const drive = readDrive();
    if (input.keys.has('KeyR') || drive.click) {
      input.keys.delete('KeyR');
      startMatch(match);
    }
  } else {
    stepMatch(match, dt, readDrive(), rng);
    playEventSounds();
  }
  if (input.mutePressed) {
    input.mutePressed = false;
    toggleMute();
  }
  renderGame(ctx, match, time);
  requestAnimationFrame(frame);
}

if (shotName) {
  // Screenshot mode: stage the scene from a fresh match, then draw one
  // frozen frame. No loop, no input, no sound.
  document.title = `Stadium Kick — ${shotName}`;
  stageShotScene(shotName, match, rng);
  renderGame(ctx, match, 1.2);
} else {
  // Idle title screen: the teams wait in formation behind the menu.
  placeForKickoff(match.teams, 0);
  match.ball.x = VIEW.width / 2;
  match.ball.y = 118 + 564 / 2;
  requestAnimationFrame(frame);
}
