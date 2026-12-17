// Space8 - Web Audio API Alert Chime
// High-priority dual-sequence bell chime for Time Ended & Session Completed notifications

let audioCtx = null;
let operationsAudioAllowed = false;

export const setOperationsAudioAllowed = (allowed) => {
  operationsAudioAllowed = Boolean(allowed);
  if (!operationsAudioAllowed && audioCtx && audioCtx.state === 'running') {
    audioCtx.suspend().catch(() => {});
  }
};

const getAudioContext = () => {
  if (!operationsAudioAllowed) return null;
  if (!audioCtx) {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (AudioContextClass) {
      audioCtx = new AudioContextClass();
    }
  }
  if (audioCtx && audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
};

// Auto-unlock on first user gesture ONLY for Admin / Staff operations accounts
if (typeof window !== 'undefined') {
  const unlockAudio = () => {
    if (!operationsAudioAllowed) return;
    try {
      const ctx = getAudioContext();
      if (ctx && ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }
    } catch {
      // Ignore
    }
  };

  window.addEventListener('click', unlockAudio, { passive: true });
  window.addEventListener('touchstart', unlockAudio, { passive: true });
  window.addEventListener('keydown', unlockAudio, { passive: true });
}

/**
 * Plays a resonant, luxury lounge alert bell.
 * Uses rich harmonics (E5, G#5, B5, E6) with a gentle reverberation decay.
 */
export const playTimeEndedSound = () => {
  if (!operationsAudioAllowed) return;
  try {
    const ctx = getAudioContext();
    if (!ctx) return;

    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }

    const playTone = (freq, startOffset, duration, gainLevel = 0.35) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, ctx.currentTime + startOffset);

      // Attack & exponential decay for crisp bell feel
      gain.gain.setValueAtTime(0.0001, ctx.currentTime + startOffset);
      gain.gain.exponentialRampToValueAtTime(gainLevel, ctx.currentTime + startOffset + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + startOffset + duration);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(ctx.currentTime + startOffset);
      osc.stop(ctx.currentTime + startOffset + duration);
    };

    // Sequence 1: Ascending chime
    playTone(659.25, 0.00, 0.65, 0.30); // E5
    playTone(830.61, 0.15, 0.65, 0.32); // G#5
    playTone(987.77, 0.30, 0.75, 0.35); // B5
    playTone(1318.51, 0.45, 1.20, 0.40); // E6

    // Sequence 2: Second attention echo after 1.25s
    playTone(830.61, 1.25, 0.60, 0.28);
    playTone(1318.51, 1.45, 1.30, 0.38);
  } catch (err) {
    console.warn('[Audio Alert] Sound playback bypassed:', err.message);
  }
};

/**
 * Plays a crisp celebratory chime when a new user booking arrives for Admin/Staff.
 */
export const playNewBookingSound = () => {
  if (!operationsAudioAllowed) return;
  try {
    const ctx = getAudioContext();
    if (!ctx) return;

    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }

    const playTone = (freq, startOffset, duration, gainLevel = 0.28) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, ctx.currentTime + startOffset);
      gain.gain.setValueAtTime(0.0001, ctx.currentTime + startOffset);
      gain.gain.exponentialRampToValueAtTime(gainLevel, ctx.currentTime + startOffset + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + startOffset + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(ctx.currentTime + startOffset);
      osc.stop(ctx.currentTime + startOffset + duration);
    };

    playTone(587.33, 0.0, 0.4, 0.24); // D5
    playTone(739.99, 0.11, 0.45, 0.26); // F#5
    playTone(880.0, 0.22, 0.65, 0.30); // A5
    playTone(1174.66, 0.34, 0.9, 0.32); // D6
  } catch (err) {
    console.warn('[Audio Alert] New booking chime bypassed:', err.message);
  }
};

/**
 * Test chime helper for settings or user preview
 */
export const testSound = () => {
  playTimeEndedSound();
};
