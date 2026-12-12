// All sound is synthesized with WebAudio: footsteps, coin and key chimes, the
// heavy clunk of a locked door, a guard's alarm sting and the win fanfare.
// No audio files, nothing loaded over the network.

let ctx = null;
let muted = false;

export function setMuted(value) { muted = value; }
export function isMuted() { return muted; }

function audio() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, seconds, { type = 'sine', gain = 0.12, slideTo = null, delay = 0 } = {}) {
  if (muted) return;
  const ac = audio();
  if (!ac) return;
  const start = ac.currentTime + delay;
  const osc = ac.createOscillator();
  const amp = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, start + seconds);
  amp.gain.setValueAtTime(gain, start);
  amp.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
  osc.connect(amp).connect(ac.destination);
  osc.start(start);
  osc.stop(start + seconds + 0.02);
}

export const sfx = {
  step() { tone(180 + Math.random() * 40, 0.05, { type: 'triangle', gain: 0.03 }); },
  coin() { tone(1180, 0.09, { gain: 0.08 }); tone(1760, 0.14, { gain: 0.07, delay: 0.06 }); },
  gem() { [880, 1174, 1568].forEach((f, i) => tone(f, 0.16, { gain: 0.08, delay: i * 0.07 })); },
  key() { tone(740, 0.12, { type: 'triangle', gain: 0.1 }); tone(1108, 0.2, { type: 'triangle', gain: 0.1, delay: 0.09 }); },
  door() { tone(120, 0.35, { type: 'sawtooth', gain: 0.06, slideTo: 60 }); tone(392, 0.25, { gain: 0.08, delay: 0.18 }); },
  locked() { tone(196, 0.12, { type: 'square', gain: 0.05 }); tone(185, 0.16, { type: 'square', gain: 0.05, delay: 0.11 }); },
  hurt() { tone(320, 0.25, { type: 'sawtooth', gain: 0.1, slideTo: 110 }); },
  alarm() { tone(988, 0.14, { type: 'square', gain: 0.06 }); tone(988, 0.14, { type: 'square', gain: 0.06, delay: 0.18 }); },
  click() { tone(660, 0.06, { type: 'triangle', gain: 0.06 }); },
  win() { [523, 659, 784, 1046, 1318].forEach((f, i) => tone(f, 0.34, { type: 'triangle', gain: 0.11, delay: i * 0.13 })); },
  lose() { [392, 330, 262, 196].forEach((f, i) => tone(f, 0.4, { type: 'triangle', gain: 0.1, delay: i * 0.18 })); },
};
