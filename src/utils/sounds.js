/**
 * Web Audio API sound effects — no external files needed.
 * All sounds are synthesized programmatically.
 * Uses a lazy singleton AudioContext to comply with browser autoplay policy.
 */

let ctx = null;

function getCtx() {
  if (!ctx) {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
  }
  // Resume if suspended (browser autoplay policy may suspend it)
  if (ctx.state === 'suspended') {
    ctx.resume();
  }
  return ctx;
}

/** Initialise the AudioContext early (call on first user interaction). */
export function initAudio() {
  getCtx();
}

/**
 * Play an oscillator note.
 * @param {number} freq       - Frequency in Hz
 * @param {number} startTime  - AudioContext time to start
 * @param {number} duration   - Duration in seconds
 * @param {string} type       - OscillatorType ('sine','square','sawtooth','triangle')
 * @param {number} gainPeak   - Peak gain (0–1)
 * @param {number} [freqEnd]  - Optional end frequency for a sweep
 */
function playNote(freq, startTime, duration, type = 'sine', gainPeak = 0.35, freqEnd = null) {
  const ac = getCtx();
  const osc = ac.createOscillator();
  const gain = ac.createGain();

  osc.connect(gain);
  gain.connect(ac.destination);

  osc.type = type;
  osc.frequency.setValueAtTime(freq, startTime);
  if (freqEnd !== null) {
    osc.frequency.linearRampToValueAtTime(freqEnd, startTime + duration);
  }

  // Quick attack, hold, then fade out
  gain.gain.setValueAtTime(0, startTime);
  gain.gain.linearRampToValueAtTime(gainPeak, startTime + 0.01);
  gain.gain.setValueAtTime(gainPeak, startTime + duration * 0.7);
  gain.gain.linearRampToValueAtTime(0, startTime + duration);

  osc.start(startTime);
  osc.stop(startTime + duration + 0.01);
}

/** Short laser "pew" — played when the blaster fires. */
export function playShoot() {
  try {
    const ac = getCtx();
    const now = ac.currentTime;
    playNote(800, now, 0.1, 'sawtooth', 0.18, 200);
  } catch (_) {}
}

/** Three ascending sine notes — correct enemy hit. */
export function playCorrectHit() {
  try {
    const ac = getCtx();
    const now = ac.currentTime;
    const notes = [523, 659, 784]; // C5, E5, G5
    notes.forEach((freq, i) => {
      playNote(freq, now + i * 0.1, 0.12, 'sine', 0.3);
    });
  } catch (_) {}
}

/** Low buzzing — wrong enemy hit. */
export function playWrongHit() {
  try {
    const ac = getCtx();
    const now = ac.currentTime;
    playNote(150, now, 0.3, 'square', 0.25);
  } catch (_) {}
}

/** Cheerful ascending arpeggio — problem cleared (3 correct hits). */
export function playProblemClear() {
  try {
    const ac = getCtx();
    const now = ac.currentTime;
    const notes = [523, 659, 784, 1047]; // C5, E5, G5, C6
    notes.forEach((freq, i) => {
      playNote(freq, now + i * 0.08, 0.1, 'sine', 0.35);
    });
  } catch (_) {}
}

/** Triumphant arpeggio — level up. */
export function playLevelUp() {
  try {
    const ac = getCtx();
    const now = ac.currentTime;
    const notes = [523, 659, 784, 1047]; // C5, E5, G5, C6
    notes.forEach((freq, i) => {
      playNote(freq, now + i * 0.12, 0.14, 'sine', 0.35);
    });
    // Hold the top note
    playNote(1047, now + notes.length * 0.12, 0.3, 'sine', 0.3);
  } catch (_) {}
}

/** Descending sad sequence — game over. */
export function playGameOver() {
  try {
    const ac = getCtx();
    const now = ac.currentTime;
    const notes = [392, 330, 262, 220]; // G4, E4, C4, A3
    notes.forEach((freq, i) => {
      playNote(freq, now + i * 0.18, 0.2, 'triangle', 0.3);
    });
  } catch (_) {}
}

/** Low warning buzz — enemy reaches the bottom. */
export function playEnemyReachBottom() {
  try {
    const ac = getCtx();
    const now = ac.currentTime;
    playNote(100, now, 0.5, 'square', 0.3);
  } catch (_) {}
}
