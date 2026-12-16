// Gentle Web Audio API chimes — zero external audio files required.
let audioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) {
    audioCtx = new Ctx();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

export function playGentleChime(type: 'timer' | 'reminder' | 'celebrate' = 'timer'): void {
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;

  const playNote = (freq: number, startOffset: number, duration: number, peakGain = 0.14) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now + startOffset);

    gain.gain.setValueAtTime(0.0001, now + startOffset);
    gain.gain.exponentialRampToValueAtTime(peakGain, now + startOffset + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + startOffset + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now + startOffset);
    osc.stop(now + startOffset + duration + 0.05);
  };

  if (type === 'timer') {
    // Warm two-tone bell (E5 -> G#5 -> B5)
    playNote(659.25, 0, 0.45, 0.15);
    playNote(830.61, 0.14, 0.55, 0.14);
    playNote(987.77, 0.28, 0.85, 0.12);
  } else if (type === 'reminder') {
    // Soft single-double chime
    playNote(587.33, 0, 0.35, 0.11);
    playNote(880.0, 0.15, 0.5, 0.1);
  } else {
    // Celebration arpeggio (C5 - E5 - G5 - C6)
    playNote(523.25, 0, 0.4, 0.12);
    playNote(659.25, 0.1, 0.4, 0.12);
    playNote(783.99, 0.2, 0.45, 0.12);
    playNote(1046.5, 0.32, 0.9, 0.14);
  }
}
