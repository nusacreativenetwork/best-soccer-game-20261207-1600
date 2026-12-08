// Every sound is synthesized with WebAudio: no audio files, no network. The context
// is created lazily on the first user gesture (browsers block audio before that),
// and every call is safe when audio is unavailable (headless runs, muted tabs).

let ctx = null;
let master = null;
let crowdGain = null;
let crowdFilter = null;
let crowdSource = null;
let muted = false;

/** Create the audio graph. Call from a user gesture; harmless otherwise. */
export function ensureAudio() {
  if (ctx !== null) {
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    return;
  }
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.5;
    master.connect(ctx.destination);
    startCrowdBed();
  } catch {
    ctx = null;
  }
}

/** A looping bed of crowd murmur whose level follows the excitement. */
function startCrowdBed() {
  const len = ctx.sampleRate * 2;
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  let last = 0;
  for (let i = 0; i < len; i += 1) {
    const white = Math.random() * 2 - 1;
    last = last * 0.94 + white * 0.06;
    data[i] = last * 2.4;
  }
  crowdSource = ctx.createBufferSource();
  crowdSource.buffer = buffer;
  crowdSource.loop = true;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = 420;
  filter.Q.value = 0.6;
  crowdFilter = filter;
  crowdGain = ctx.createGain();
  crowdGain.gain.value = 0.05;
  crowdSource.connect(filter);
  filter.connect(crowdGain);
  crowdGain.connect(master);
  crowdSource.start();
}

/** Raise or lower the crowd bed (0 = quiet, 1 = roaring). The murmur also
 *  brightens as it swells, like a real crowd finding its voice. */
export function setCrowd(level) {
  if (!ctx || !crowdGain) return;
  const target = muted ? 0 : 0.04 + level * 0.22;
  crowdGain.gain.setTargetAtTime(target, ctx.currentTime, 0.4);
  if (crowdFilter) {
    crowdFilter.frequency.setTargetAtTime(420 + level * 500, ctx.currentTime, 0.4);
  }
}

/** A short thump for a kick: a sine burst pitched down fast. */
export function playKick(power) {
  if (!ctx || muted) return;
  const t = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(150 + power * 60, t);
  osc.frequency.exponentialRampToValueAtTime(48, t + 0.12);
  gain.gain.setValueAtTime(0.5 * (0.4 + power), t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
  osc.connect(gain);
  gain.connect(master);
  osc.start(t);
  osc.stop(t + 0.16);
}

/** A two-tone referee whistle. `long` stretches it for full time. */
export function playWhistle(long) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime;
  const blows = long ? [0, 0.35, 0.7] : [0];
  for (const off of blows) {
    const t = t0 + off;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(2350, t);
    osc.frequency.setValueAtTime(2100, t + 0.06);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(0.16, t + 0.02);
    gain.gain.setValueAtTime(0.16, t + (long ? 0.28 : 0.16));
    gain.gain.exponentialRampToValueAtTime(0.001, t + (long ? 0.32 : 0.2));
    osc.connect(gain);
    gain.connect(master);
    osc.start(t);
    osc.stop(t + (long ? 0.34 : 0.22));
  }
}

/** The goal roar: a swell of filtered noise plus a rising chime. */
export function playGoalCheer() {
  if (!ctx || muted) return;
  const t = ctx.currentTime;
  const len = ctx.sampleRate * 1.6;
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(500, t);
  filter.frequency.linearRampToValueAtTime(1100, t + 1.2);
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.001, t);
  gain.gain.exponentialRampToValueAtTime(0.55, t + 0.12);
  gain.gain.exponentialRampToValueAtTime(0.001, t + 1.6);
  src.connect(filter);
  filter.connect(gain);
  gain.connect(master);
  src.start(t);
  const notes = [523, 659, 784, 1047];
  notes.forEach((freq, i) => {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.value = freq;
    g.gain.setValueAtTime(0.0001, t + 0.08 + i * 0.09);
    g.gain.exponentialRampToValueAtTime(0.14, t + 0.1 + i * 0.09);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.7 + i * 0.09);
    osc.connect(g);
    g.connect(master);
    osc.start(t + 0.08 + i * 0.09);
    osc.stop(t + 0.8 + i * 0.09);
  });
}

/** A soft click for menu movement. */
export function playClick() {
  if (!ctx || muted) return;
  const t = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.value = 880;
  gain.gain.setValueAtTime(0.12, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + 0.07);
  osc.connect(gain);
  gain.connect(master);
  osc.start(t);
  osc.stop(t + 0.08);
}

export function toggleMute() {
  muted = !muted;
  if (master) master.gain.value = muted ? 0 : 0.5;
  return muted;
}
