// Small synthesized sounds (no audio files). Finger taps are silent on purpose.

const MUTE_KEY = 'santa-studio-muted';
let audio;

function context() {
  if (!audio) {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return null;
    audio = new AudioContext();
  }
  if (audio.state === 'suspended') audio.resume().catch(() => {});
  return audio;
}

export const sound = {
  get muted() { return localStorage.getItem(MUTE_KEY) === '1'; },
  set muted(value) { try { localStorage.setItem(MUTE_KEY, value ? '1' : '0'); } catch { /* ignore */ } },
  /** Call from a click/tap so browsers allow sound later. */
  unlock() { context(); },
};

function tone(freq, { at = 0, length = 0.4, type = 'sine', volume = 0.12, slideTo } = {}) {
  const ctx = context();
  if (!ctx || sound.muted) return;
  const start = ctx.currentTime + at;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, start + length);
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(volume, start + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
  osc.connect(gain).connect(ctx.destination);
  osc.start(start);
  osc.stop(start + length + 0.05);
}

function noise({ length = 0.3, volume = 0.1, from = 1200, to = 300, at = 0 } = {}) {
  const ctx = context();
  if (!ctx || sound.muted) return;
  const start = ctx.currentTime + at;
  const buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * length), ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(from, start);
  filter.frequency.exponentialRampToValueAtTime(to, start + length);
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(volume, start);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
  source.connect(filter).connect(gain).connect(ctx.destination);
  source.start(start);
}

export const sfx = {
  chime() { [1046, 1318, 1568].forEach((f, i) => tone(f, { at: i * 0.08, length: 0.9, type: 'triangle', volume: 0.07 })); },
  clink() { tone(2093, { length: 0.35, volume: 0.06 }); tone(2637, { at: 0.06, length: 0.4, volume: 0.05 }); },
  whoosh() { noise({ length: 0.6, volume: 0.12, from: 400, to: 2400 }); },
  shimmer() { for (let i = 0; i < 8; i++) tone(1500 + Math.random() * 1500, { at: i * 0.05, length: 0.3, volume: 0.03 }); },
  tick() { tone(880, { length: 0.08, type: 'square', volume: 0.03 }); },
  shutter() { noise({ length: 0.12, volume: 0.25, from: 3000, to: 800 }); noise({ at: 0.09, length: 0.1, volume: 0.18, from: 2000, to: 600 }); },
};
