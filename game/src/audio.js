// Every sound is synthesised with WebAudio at run time: no audio files,
// no network, and the game stays a handful of static files. Sounds are
// created lazily on the first user gesture so browsers allow them.
let audioContext = null;
let muted = false;
let crowdGain = null;
let crowdSource = null;

function ensureContext() {
  if (audioContext) return audioContext;
  const Ctor = window.AudioContext || window.webkitAudioContext;
  if (!Ctor) return null;
  audioContext = new Ctor();
  return audioContext;
}

export function unlockAudio() {
  const ctx = ensureContext();
  if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
}

export function toggleMute() {
  muted = !muted;
  if (crowdGain) crowdGain.gain.value = muted ? 0 : 0.05;
  return muted;
}

export function isMuted() {
  return muted;
}

// A short filtered-noise thump for kicks and passes.
function thump(frequency, duration, volume) {
  if (muted) return;
  const ctx = ensureContext();
  if (!ctx) return;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(frequency, ctx.currentTime);
  osc.frequency.exponentialRampToValueAtTime(Math.max(30, frequency * 0.4), ctx.currentTime + duration);
  gain.gain.setValueAtTime(volume, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
  osc.connect(gain).connect(ctx.destination);
  osc.start();
  osc.stop(ctx.currentTime + duration + 0.02);
}

// A soft click for a pass.
function click(volume) {
  if (muted) return;
  const ctx = ensureContext();
  if (!ctx) return;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'triangle';
  osc.frequency.value = 720;
  gain.gain.setValueAtTime(volume, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.07);
  osc.connect(gain).connect(ctx.destination);
  osc.start();
  osc.stop(ctx.currentTime + 0.08);
}

export function playKick(power) {
  thump(150 + power * 90, 0.12, 0.25 + power * 0.3);
}

export function playPass() {
  click(0.16);
}

export function playBounce() {
  thump(220, 0.06, 0.1);
}

// The referee's whistle: two rising tones.
export function playWhistle(blasts) {
  if (muted) return;
  const ctx = ensureContext();
  if (!ctx) return;
  const count = blasts || 1;
  for (let i = 0; i < count; i += 1) {
    const start = ctx.currentTime + i * 0.28;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(2100, start);
    osc.frequency.setValueAtTime(2350, start + 0.08);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(0.12, start + 0.02);
    gain.gain.setValueAtTime(0.12, start + 0.18);
    gain.gain.exponentialRampToValueAtTime(0.001, start + 0.24);
    osc.connect(gain).connect(ctx.destination);
    osc.start(start);
    osc.stop(start + 0.26);
  }
}

// A looping bed of crowd murmur, built from filtered noise, that swells
// on a goal. Starts quiet; cheer() lifts it for a few seconds.
export function startCrowdBed() {
  const ctx = ensureContext();
  if (!ctx || crowdSource) return;
  const length = ctx.sampleRate * 2;
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * 0.5;
  crowdSource = ctx.createBufferSource();
  crowdSource.buffer = buffer;
  crowdSource.loop = true;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = 500;
  filter.Q.value = 0.6;
  crowdGain = ctx.createGain();
  crowdGain.gain.value = muted ? 0 : 0.05;
  crowdSource.connect(filter).connect(crowdGain).connect(ctx.destination);
  crowdSource.start();
}

export function playCheer() {
  if (muted) return;
  const ctx = ensureContext();
  if (!ctx) return;
  startCrowdBed();
  if (!crowdGain) return;
  const now = ctx.currentTime;
  crowdGain.gain.cancelScheduledValues(now);
  crowdGain.gain.setValueAtTime(crowdGain.gain.value, now);
  crowdGain.gain.linearRampToValueAtTime(0.5, now + 0.15);
  crowdGain.gain.exponentialRampToValueAtTime(0.06, now + 2.8);
  // A rising whistle of delight over the roar.
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(600, now);
  osc.frequency.exponentialRampToValueAtTime(1400, now + 0.5);
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(0.08, now + 0.2);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 1.2);
  osc.connect(gain).connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 1.3);
}
