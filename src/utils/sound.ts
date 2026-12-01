// Synthesized tactile wooden Soroban bead sound using Web Audio API

let audioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const AudioContextClass =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioContextClass) return null;
    audioCtx = new AudioContextClass();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

export function playBeadClack(pitchOffset = 0, intensity = 1): void {
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;

  // Short filtered woody knock (bandpass noise + resonant wood body)
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  const filter = ctx.createBiquadFilter();

  const baseFreq = 640 + pitchOffset * 18 + (Math.random() * 40 - 20);
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(baseFreq * 1.6, now);
  osc.frequency.exponentialRampToValueAtTime(baseFreq * 0.65, now + 0.038);

  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(1450 + pitchOffset * 25, now);
  filter.Q.setValueAtTime(2.6, now);

  const vol = Math.min(0.22, 0.14 * intensity);
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(vol, now + 0.0025);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.048);

  osc.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);

  osc.start(now);
  osc.stop(now + 0.055);
}

export function playResetSweep(): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  for (let i = 0; i < 5; i++) {
    setTimeout(() => {
      playBeadClack(i * 2 - 4, 0.75);
    }, i * 18);
  }
}
