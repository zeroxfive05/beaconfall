// audio.js — tiny WebAudio synth: no audio files, no network, all blips
// generated. One job: make the scan answer and the discovery land.
// (Sounds start only after the first user gesture, per browser policy.)

let ctx = null;
let muted = false;
let thrustNode = null;

function ensure() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    // Thrust hum: a low oscillator + gain, silent until thrusting.
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.value = 52;
    const gain = ctx.createGain();
    gain.gain.value = 0;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 220;
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    thrustNode = { osc, gain };
  }
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

function blip(freq, dur, type = 'sine', vol = 0.12, slideTo = null) {
  if (muted) return;
  const ac = ensure();
  if (!ac) return;
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, ac.currentTime);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ac.currentTime + dur);
  gain.gain.setValueAtTime(vol, ac.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + dur);
  osc.connect(gain);
  gain.connect(ac.destination);
  osc.start();
  osc.stop(ac.currentTime + dur + 0.02);
}

export const sfx = {
  unlock() { ensure(); },
  scan() { blip(880, 0.35, 'sine', 0.1, 1320); },
  beacon() {
    // A discovery that lands: a rising three-note chime.
    blip(523, 0.22, 'sine', 0.12);
    setTimeout(() => blip(659, 0.22, 'sine', 0.12), 90);
    setTimeout(() => blip(784, 0.4, 'sine', 0.14), 180);
  },
  mine() { blip(220, 0.08, 'triangle', 0.06, 330); },
  dock() { blip(392, 0.18, 'triangle', 0.1); },
  warn() { blip(196, 0.3, 'square', 0.07, 147); },
  win() {
    [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => blip(f, 0.5, 'sine', 0.13), i * 130));
  },
  lose() { blip(220, 0.9, 'sawtooth', 0.09, 55); },
  setThrust(on) {
    if (!thrustNode) return;
    const t = ctx.currentTime;
    thrustNode.gain.gain.setTargetAtTime(muted || !on ? 0 : 0.045, t, 0.08);
  },
  toggleMute() {
    muted = !muted;
    if (thrustNode) thrustNode.gain.gain.value = 0;
    return muted;
  },
  isMuted() { return muted; },
};
