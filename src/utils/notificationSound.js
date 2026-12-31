/**
 * Short notification tones made with the Web Audio API (no sound files, no
 * outside links). Browsers block audio until the person has clicked, tapped
 * or pressed a key on the page, so the audio is unlocked on that first
 * interaction; before it, a tone is simply skipped.
 */

let ctx = null;
let unlocked = false;
let lastPlayed = 0;
const MIN_GAP_MS = 1200; // a burst of messages rings once

const TONES = {
  // Two soft rising notes, like most chat apps.
  chat: [
    { freq: 880, at: 0, length: 0.12 },
    { freq: 1320, at: 0.13, length: 0.16 },
  ],
  // A brighter three-note chime for a mention.
  mention: [
    { freq: 988, at: 0, length: 0.1 },
    { freq: 1319, at: 0.11, length: 0.1 },
    { freq: 1760, at: 0.22, length: 0.18 },
  ],
  // One clear note for task, leave and other alerts.
  alert: [
    { freq: 660, at: 0, length: 0.14 },
    { freq: 990, at: 0.15, length: 0.22 },
  ],
};

const AudioCtx = typeof window !== 'undefined' ? window.AudioContext || window.webkitAudioContext : null;

function unlock() {
  if (unlocked || !AudioCtx) return;
  try {
    ctx = ctx || new AudioCtx();
    if (ctx.state === 'suspended') ctx.resume();
    unlocked = true;
    ['pointerdown', 'keydown', 'touchstart'].forEach((e) => window.removeEventListener(e, unlock, true));
  } catch {
    // Audio not available; tones stay silent.
  }
}

if (typeof window !== 'undefined') {
  ['pointerdown', 'keydown', 'touchstart'].forEach((e) =>
    window.addEventListener(e, unlock, { capture: true, passive: true }),
  );
}

/** Play a tone: 'chat', 'mention' or 'alert'. Silent until the first user interaction. */
export function playNotificationSound(kind = 'alert') {
  if (!unlocked || !ctx) return;
  const now = Date.now();
  if (now - lastPlayed < MIN_GAP_MS) return;
  lastPlayed = now;
  try {
    if (ctx.state === 'suspended') ctx.resume();
    const start = ctx.currentTime + 0.01;
    for (const note of TONES[kind] || TONES.alert) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = note.freq;
      const t = start + note.at;
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.18, t + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + note.length);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + note.length + 0.02);
    }
  } catch {
    // Never let a sound break the page.
  }
}
