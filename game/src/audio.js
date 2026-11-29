// Wreckyard — a physics sandbox. The sounds: a handful of tiny WebAudio
// blips — a pop when something spawns, a thud on a hard landing, a chime
// when a goal lands, a boom for the bomb. No audio files, no network.
// The context is created on the first gesture, so it never complains
// about autoplay.

let ctx = null;
let lastThud = 0;

function audio() {
  if (ctx) return ctx;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  } catch {
    return null;
  }
  return ctx;
}

function tone(freq, dur, type, gain) {
  const ac = audio();
  if (!ac) return;
  try {
    const o = ac.createOscillator();
    const g = ac.createGain();
    o.type = type;
    o.frequency.value = freq;
    g.gain.setValueAtTime(gain, ac.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + dur);
    o.connect(g);
    g.connect(ac.destination);
    o.start();
    o.stop(ac.currentTime + dur);
  } catch { /* sound is decoration; a failure never breaks the game */ }
}

function noise(dur, gain, low) {
  const ac = audio();
  if (!ac) return;
  try {
    const len = Math.floor(ac.sampleRate * dur);
    const buf = ac.createBuffer(1, len, ac.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ac.createBufferSource();
    src.buffer = buf;
    const filter = ac.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = low;
    const g = ac.createGain();
    g.gain.value = gain;
    src.connect(filter);
    filter.connect(g);
    g.connect(ac.destination);
    src.start();
  } catch { /* ignore */ }
}

export function sfx(name) {
  if (name === 'tap') tone(520, 0.05, 'triangle', 0.05);
  else if (name === 'pop') tone(340, 0.09, 'sine', 0.12);
  else if (name === 'clank') { tone(180, 0.12, 'square', 0.08); noise(0.06, 0.1, 900); }
  else if (name === 'poof') noise(0.15, 0.12, 600);
  else if (name === 'boom') { noise(0.5, 0.4, 320); tone(55, 0.45, 'sine', 0.3); }
  else if (name === 'chime') { tone(660, 0.18, 'sine', 0.14); setTimeout(() => tone(880, 0.25, 'sine', 0.14), 90); }
  else if (name === 'thud') {
    const now = performance.now();
    if (now - lastThud < 90) return;
    lastThud = now;
    noise(0.08, 0.14, 300);
  }
}
